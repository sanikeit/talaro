// Invoke actual workflow steps against PostgreSQL while keeping SDK composition
// out of these focused tests. Set HOLD_TEST_DATABASE_URL to a disposable database.
jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, invoke: any, compensate: any) =>
    Object.assign(invoke, { compensate }),
  createWorkflow: () => jest.fn(),
  StepResponse: class {
    constructor(
      public output: any,
      public compensation: any,
    ) {}
  },
  WorkflowResponse: class {},
  transform: jest.fn(),
}));
jest.mock("@medusajs/medusa/core-flows", () => ({
  createRemoteLinkStep: jest.fn(),
}));
import {
  createHoldStep,
  transitionHoldStep,
  transitionHoldWorkflow,
  transitionPatch,
  eligibleOffer,
} from "..";
import {
  GET,
  POST,
  renderPage,
} from "../../../api/public/holds/action/[seller_token]/route";
import { Migration20261130120000 } from "../../../modules/seller-hold/migrations/Migration20261130120000";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
const offer = {
  id: "offer_test",
  seller_id: "seller_test",
  seller: { status: "open" },
  product: { status: "published" },
  prices: [{ amount: 50, currency_code: "inr" }],
};
const now = new Date();
const pending = {
  status: "requested",
  expires_at: new Date(now.getTime() + 60000),
};
test("all dynamic HTML text is escaped", () => {
  const attack = `<img src=x onerror="alert('x')">&`;
  const html = renderPage(
    {
      ...pending,
      buyer_name: attack,
      buyer_phone: attack,
      rejection_reason: attack,
      seller_token: '" onmouseover="x',
    },
    attack,
    attack,
  );
  expect(html).not.toContain(attack);
  expect(html).toContain("&lt;img");
  expect(html).toContain('method="post"');
});
test.each(["confirm", "reject", undefined])(
  "link previews cannot mutate (%s)",
  async (action) => {
    const service = {
      listStockHolds: jest
        .fn()
        .mockResolvedValue([{ ...pending, seller_token: "abc" }]),
      updateStockHolds: jest.fn(),
    };
    const res: any = {
      setHeader: jest.fn(),
      type: jest.fn().mockReturnThis(),
      send: jest.fn(),
    };
    await GET(
      {
        params: { seller_token: "abc" },
        query: { action },
        scope: {
          resolve: (key: string) =>
            key === ContainerRegistrationKeys.QUERY
              ? { graph: async () => ({ data: [] }) }
              : service,
        },
      } as any,
      res,
    );
    expect(service.updateStockHolds).not.toHaveBeenCalled();
  },
);
test("POST rejects missing CSRF proof", async () => {
  const res: any = {
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    send: jest.fn(),
  };
  await POST({ headers: {}, body: { action: "confirm" } } as any, res);
  expect(res.status).toHaveBeenCalledWith(403);
});
test("state machine rejects terminal, expired, and invalid transitions", () => {
  for (const status of ["rejected", "expired", "cancelled", "picked_up"])
    for (const action of ["confirm", "reject", "pickup", "cancel"])
      expect(() =>
        transitionPatch({ ...pending, status }, action, now),
      ).toThrow();
  expect(() => transitionPatch(pending, "pickup", now)).toThrow();
  expect(() =>
    transitionPatch({ ...pending, expires_at: now }, "confirm", now),
  ).toThrow();
  expect(transitionPatch(pending, "confirm", now)?.status).toBe("confirmed");
  expect(
    transitionPatch({ ...pending, status: "confirmed" }, "pickup", now)?.status,
  ).toBe("picked_up");
  expect(transitionPatch(pending, "cancel", now)?.status).toBe("cancelled");
});
test("only public, live, priced offers are eligible", () => {
  expect(eligibleOffer(offer)).toBe(true);
  for (const patch of [
    { deleted_at: now },
    { seller: { status: "suspended" } },
    { product: { status: "draft" } },
    { prices: [] },
  ])
    expect(eligibleOffer({ ...offer, ...patch })).toBe(false);
});
const databaseSuite = process.env.HOLD_TEST_DATABASE_URL
  ? describe
  : describe.skip;
databaseSuite("database concurrency and compensation", () => {
  const { knex } = require("@medusajs/framework/mikro-orm/knex");
  let pg: any;
  const container = {
    resolve: (key: string) =>
      key === ContainerRegistrationKeys.PG_CONNECTION
        ? pg
        : { graph: async () => ({ data: [offer] }) },
  };
  const invoke = (step: any, input: any) => step(input, { container });
  beforeAll(async () => {
    pg = knex({
      client: "pg",
      connection: process.env.HOLD_TEST_DATABASE_URL,
      pool: { min: 0, max: 10 },
    });
    await pg.raw(
      `CREATE TABLE stock_hold (id text primary key, offer_id text, seller_id text, buyer_phone text, buyer_name text, status text, token text, seller_token text, requested_at timestamptz, expires_at timestamptz, responded_at timestamptz, seller_action text, rejection_reason text, notes text, deleted_at timestamptz, updated_at timestamptz default now())`,
    );
    const statements: string[] = [];
    await Migration20261130120000.prototype.up.call({
      addSql: (sql: string) => statements.push(sql),
    } as any);
    for (const sql of statements) await pg.raw(sql);
  });
  afterAll(async () => {
    await pg.schema.dropTableIfExists("stock_hold");
    await pg.destroy();
  });
  beforeEach(async () => {
    await pg("stock_hold").delete();
  });
  test("simultaneous requests yield exactly one active hold", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        invoke(createHoldStep, {
          offer_id: offer.id,
          buyer_phone: `+9198765432${String(i).padStart(2, "0")}`,
          buyer_name: "Buyer",
        }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await pg("stock_hold")).toHaveLength(1);
  });
  test("concurrent seller decisions cannot overwrite each other", async () => {
    const created = await invoke(createHoldStep, {
      offer_id: offer.id,
      buyer_phone: "+919876543210",
      buyer_name: "Buyer",
    });
    const results = await Promise.allSettled(
      ["confirm", "reject"].map((action) =>
        invoke(transitionHoldStep, {
          seller_token: created.output.hold.seller_token,
          action,
        }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
  test("creation compensation releases the offer", async () => {
    const result = await invoke(createHoldStep, {
      offer_id: offer.id,
      buyer_phone: "+919876543210",
      buyer_name: "Buyer",
    });
    await (createHoldStep as any).compensate(result.compensation, {
      container,
    });
    expect(await pg("stock_hold")).toHaveLength(0);
  });
  test("unique index rejects writers bypassing the workflow", async () => {
    const base = { offer_id: offer.id, status: "requested" };
    const results = await Promise.allSettled(
      ["a", "b"].map((id) => pg("stock_hold").insert({ ...base, id })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failure = results.find(
      (r) => r.status === "rejected",
    ) as PromiseRejectedResult;
    expect(failure.reason.code).toBe("23505");
  });
  test("expired holds release the slot and cannot be confirmed", async () => {
    const old = await invoke(createHoldStep, {
      offer_id: offer.id,
      buyer_phone: "+919876543210",
      buyer_name: "Buyer",
    });
    await pg("stock_hold")
      .where({ id: old.output.hold.id })
      .update({ expires_at: new Date(0) });
    await expect(
      invoke(transitionHoldStep, {
        seller_token: old.output.hold.seller_token,
        action: "confirm",
      }),
    ).rejects.toThrow();
    await invoke(createHoldStep, {
      offer_id: offer.id,
      buyer_phone: "+919876543211",
      buyer_name: "Buyer",
    });
    expect(await pg("stock_hold").where({ status: "expired" })).toHaveLength(1);
    expect(await pg("stock_hold").where({ status: "requested" })).toHaveLength(
      1,
    );
  });
  test("transition compensation restores state but preserves subsequent decisions", async () => {
    const created = await invoke(createHoldStep, {
      offer_id: offer.id,
      buyer_phone: "+919876543210",
      buyer_name: "Buyer",
    });
    const input = {
      seller_token: created.output.hold.seller_token,
      action: "confirm",
    };
    const confirmed = await invoke(transitionHoldStep, input);
    await (transitionHoldStep as any).compensate(confirmed.compensation, {
      container,
    });
    expect((await pg("stock_hold").first()).status).toBe("requested");
    const again = await invoke(transitionHoldStep, input);
    await invoke(transitionHoldStep, {
      token: created.output.hold.token,
      action: "cancel",
    });
    await (transitionHoldStep as any).compensate(again.compensation, {
      container,
    });
    expect((await pg("stock_hold").first()).status).toBe("cancelled");
  });
  test("wrong seller and buyer tokens cannot transition the hold", async () => {
    const created = await invoke(createHoldStep, {
      offer_id: offer.id,
      buyer_phone: "+919876543210",
      buyer_name: "Buyer",
    });
    await expect(
      invoke(transitionHoldStep, {
        id: created.output.hold.id,
        seller_id: "other",
        action: "confirm",
      }),
    ).rejects.toThrow();
    await expect(
      invoke(transitionHoldStep, {
        token: created.output.hold.token,
        action: "confirm",
      }),
    ).rejects.toThrow();
    expect((await pg("stock_hold").first()).status).toBe("requested");
  });
});

test("valid form POST invokes only the selected seller action and redirects", async () => {
  const run = jest.fn().mockResolvedValue({ result: { status: "confirmed" } });
  (transitionHoldWorkflow as unknown as jest.Mock).mockReturnValue({ run });
  const nonce = "a".repeat(64);
  const res: any = { setHeader: jest.fn(), redirect: jest.fn() };
  await POST(
    {
      headers: { cookie: `hold_csrf=${nonce}` },
      params: { seller_token: "seller-secret" },
      body: { csrf: nonce, action: "confirm" },
      scope: {},
    } as any,
    res,
  );
  expect(run).toHaveBeenCalledWith({
    input: {
      seller_token: "seller-secret",
      action: "confirm",
      reason: undefined,
    },
  });
  expect(res.redirect).toHaveBeenCalledWith(
    303,
    "/public/holds/action/seller-secret",
  );
});
test("expired link previews do not persist expiry", async () => {
  const service = {
    listStockHolds: async () => [{ ...pending, expires_at: new Date(0) }],
    updateStockHolds: jest.fn(),
  };
  const res: any = {
    setHeader: jest.fn(),
    type: jest.fn().mockReturnThis(),
    send: jest.fn(),
  };
  await GET(
    {
      params: { seller_token: "abc" },
      query: { action: "confirm" },
      scope: {
        resolve: (key: string) =>
          key === ContainerRegistrationKeys.QUERY
            ? { graph: async () => ({ data: [] }) }
            : service,
      },
    } as any,
    res,
  );
  expect(service.updateStockHolds).not.toHaveBeenCalled();
  expect(res.send.mock.calls[0][0]).not.toContain("<form");
});
