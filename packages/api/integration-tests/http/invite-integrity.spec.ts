import { resetReferralQuotaWorkflow } from "../../src/workflows/seller/update-referral-quota";
import { asValue } from "@medusajs/framework/awilix";
import { createMedusaContainer, ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { SELLER_REFERRAL_MODULE } from "../../src/modules/seller-referral";
import { randomUUID } from "node:crypto";
import { knex } from "@medusajs/framework/mikro-orm/knex";
import {
  consumeInvite,
  undoInviteConsumption,
} from "../../src/utils/invite-consumption";
import {
  issueSellerInviteWorkflow,
  reserveSellerInvite,
  undoSellerInvite,
} from "../../src/workflows/seller/issue-seller-invite";
import { POST as issue } from "../../src/api/vendor/invites/route";
import { GET as holds } from "../../src/api/vendor/holds/route";
import { POST as confirm } from "../../src/api/vendor/holds/[id]/confirm/route";
import { POST as reject } from "../../src/api/vendor/holds/[id]/reject/route";
import { POST as pickup } from "../../src/api/vendor/holds/[id]/pickup/route";

// Dedicated database URL required; each suite uses an isolated schema.
const url = process.env.INVITE_TEST_DATABASE_URL;
(url ? describe : describe.skip)("PostgreSQL invite integrity", () => {
  const schema = `invite_test_${randomUUID().replace(/-/g, "")}`;
  let db: any;
  beforeAll(async () => {
    db = knex({
      client: "pg",
      connection: url,
      pool: { min: 0, max: 12 },
      searchPath: [schema],
    });
    await db.raw(`CREATE SCHEMA ${schema}`);
    await db.raw(`CREATE TABLE ${schema}.seller_invite (
      id text PRIMARY KEY, code text UNIQUE, created_by text, referred_by_seller_id text,
      role text, max_uses integer DEFAULT 1, use_count integer DEFAULT 0,
      status text DEFAULT 'active', expires_at timestamptz DEFAULT now() + interval '14 days',
      used_at timestamptz, used_by_seller_id text, updated_at timestamptz, deleted_at timestamptz)`);
    await db.raw(`CREATE TABLE ${schema}.seller_invite_consumption (
      invite_id text REFERENCES ${schema}.seller_invite(id), seller_id text,
      created_at timestamptz DEFAULT now(), PRIMARY KEY(invite_id, seller_id))`);
    await db.raw(`CREATE TABLE ${schema}.seller_referral (
      id text PRIMARY KEY, seller_id text UNIQUE, verification_tier text,
      quota_generation integer DEFAULT 0, invite_quota integer, invite_quota_resets_at timestamptz, updated_at timestamptz, deleted_at timestamptz)`);
  });
  beforeEach(async () => {
    await db.raw(
      `TRUNCATE ${schema}.seller_invite_consumption, ${schema}.seller_invite, ${schema}.seller_referral CASCADE`,
    );
  });
  afterAll(async () => {
    if (db) {
      await db.raw(`DROP SCHEMA ${schema} CASCADE`);
      await db.destroy();
    }
  });

  it("allows exactly one concurrent single-use registration claim", async () => {
    await db("seller_invite").insert({ id: "single" });
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, (_, i) =>
        consumeInvite(db, "single", `seller-${i}`),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await db("seller_invite").first()).use_count).toBe(1);
  });
  it("compensates only the failed registration and tolerates repeated compensation", async () => {
    await db("seller_invite").insert({ id: "multi", max_uses: 2 });
    await Promise.all([
      consumeInvite(db, "multi", "a"),
      consumeInvite(db, "multi", "b"),
    ]);
    await undoInviteConsumption(db, "multi", "a");
    await undoInviteConsumption(db, "multi", "a");
    const invite = await db("seller_invite").first();
    expect(invite.use_count).toBe(1);
    expect(invite.used_by_seller_id).toBe("b");
    await consumeInvite(db, "multi", "b");
    expect((await db("seller_invite").first()).use_count).toBe(1);
  });
  it.each(["expired", "revoked"])("rejects %s invites", async (status) => {
    await db("seller_invite").insert({ id: "invalid", status });
    await expect(consumeInvite(db, "invalid", "a")).rejects.toThrow();
  });
  it("rolls back quota and invite when remote-link creation fails", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 1,
      invite_quota_resets_at: new Date(Date.now() + 86400000),
    });
    const container = createMedusaContainer();
    container.register({
      [ContainerRegistrationKeys.PG_CONNECTION]: asValue(db),
      [ContainerRegistrationKeys.LINK]: asValue({
        create: async () => {
          throw new Error("link failure");
        },
        dismiss: jest.fn(),
      }),
      [SELLER_REFERRAL_MODULE]: asValue({
        listSellerReferrals: async () => [{ verification_tier: "INCOMPLETE" }],
      }),
      [ContainerRegistrationKeys.QUERY]: asValue({ graph: jest.fn() }),
    });
    const execution = await issueSellerInviteWorkflow(container).run({
      input: { sellerId: "seller" },
      throwOnError: false,
    });
    expect(execution.transaction.getState()).toBe("reverted");
    expect(execution.errors.length).toBeGreaterThan(0);
    expect(await db("seller_invite")).toHaveLength(0);
    expect((await db("seller_referral").first()).invite_quota).toBe(1);
  });
  it("activates an invite only after its remote link is created", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 1,
      invite_quota_resets_at: new Date(Date.now() + 86400000),
    });
    const create = jest.fn(async () => {
      expect((await db("seller_invite").first()).status).toBe("pending");
    });
    const container = createMedusaContainer();
    container.register({
      [ContainerRegistrationKeys.PG_CONNECTION]: asValue(db),
      [ContainerRegistrationKeys.LINK]: asValue({ create, dismiss: jest.fn() }),
      [SELLER_REFERRAL_MODULE]: asValue({
        listSellerReferrals: async () => [{ verification_tier: "INCOMPLETE" }],
      }),
      [ContainerRegistrationKeys.QUERY]: asValue({ graph: jest.fn() }),
    });
    const { result, errors } = await issueSellerInviteWorkflow(container).run({
      input: { sellerId: "seller" },
    });
    expect(errors).toHaveLength(0);
    expect(create).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("active");
    expect((await db("seller_referral").first()).invite_quota).toBe(0);
  });
  it("does not replenish spent quota before the next reset", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 0,
      invite_quota_resets_at: new Date(Date.now() + 86400000),
    });
    const container = createMedusaContainer();
    container.register({
      [ContainerRegistrationKeys.PG_CONNECTION]: asValue(db),
    });
    const { result } = await resetReferralQuotaWorkflow(container).run({
      input: { referralId: "ref" },
    });
    expect(result.reset).toBe(false);
    expect((await db("seller_referral").first()).invite_quota).toBe(0);
  });
  it.each([
    { expires_at: new Date(0) },
    { deleted_at: new Date() },
    { status: "pending" },
  ])("rejects an unusable invite %o", async (fields) => {
    await db("seller_invite").insert({ id: "unusable", ...fields });
    await expect(consumeInvite(db, "unusable", "seller")).rejects.toThrow();
    expect((await db("seller_invite").first()).use_count).toBe(0);
  });
  it("preserves concurrent penalties during a reservation refund", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 3,
      invite_quota_resets_at: new Date(Date.now() + 86400000),
    });
    const reservation = await reserveSellerInvite(db, "seller", true);
    await db("seller_referral").update({
      invite_quota: db.raw("invite_quota - 1"),
      invite_quota_resets_at: new Date(Date.now() + 90 * 86400000),
    });
    await undoSellerInvite(db, reservation);
    expect((await db("seller_referral").first()).invite_quota).toBe(2);
  });
  it("does not refund an old reservation into a new quota period", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 3,
      invite_quota_resets_at: new Date(Date.now() + 86400000),
    });
    const reservation = await reserveSellerInvite(db, "seller", true);
    await db("seller_referral").update({ invite_quota_resets_at: new Date(0) });
    await reserveSellerInvite(db, "seller", true);
    await undoSellerInvite(db, reservation);
    expect((await db("seller_referral").first()).invite_quota).toBe(2);
  });
  it("rolls back a quota debit when invite insertion fails", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 3,
      invite_quota_resets_at: new Date(Date.now() + 86400000),
    });
    await db.raw(
      "ALTER TABLE seller_invite ADD CONSTRAINT fail_insert CHECK (max_uses < 0)",
    );
    try {
      await expect(reserveSellerInvite(db, "seller", true)).rejects.toThrow();
      expect((await db("seller_referral").first()).invite_quota).toBe(3);
    } finally {
      await db.raw("ALTER TABLE seller_invite DROP CONSTRAINT fail_insert");
    }
  });
  it("resets once and cannot overspend under concurrent issuance", async () => {
    await db("seller_referral").insert({
      id: "ref",
      seller_id: "seller",
      verification_tier: "VERIFIED",
      invite_quota: 0,
      invite_quota_resets_at: new Date(0),
    });
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () => reserveSellerInvite(db, "seller", true)),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect((await db("seller_referral").first()).invite_quota).toBe(0);
    expect(await db("seller_invite")).toHaveLength(3);
    const success = results.find(
      (r) => r.status === "fulfilled",
    ) as PromiseFulfilledResult<any>;
    await undoSellerInvite(db, success.value);
    await undoSellerInvite(db, success.value);
    expect((await db("seller_referral").first()).invite_quota).toBe(1);
    expect(await db("seller_invite")).toHaveLength(2);
  });
});

describe("vendor identity boundary", () => {
  it.each([issue, holds, confirm, reject, pickup])(
    "rejects a forged seller header without authenticated context",
    async (handler) => {
      await expect(
        handler({ headers: { "x-seller-id": "victim" } } as any, {} as any),
      ).rejects.toThrow("Seller context required");
    },
  );
  it.each([confirm, reject, pickup])(
    "does not let an authenticated seller act on another seller's hold",
    async (handler) => {
      const trx = Object.assign(
        jest.fn(() => {
          const chain: any = {
            where: () => chain,
            whereNull: () => chain,
            forUpdate: () => chain,
            first: async () => ({
              id: "hold",
              seller_id: "victim",
              status: "requested",
            }),
          };
          return chain;
        }),
        {},
      );
      const pg = { transaction: async (fn: any) => fn(trx) };
      const scope = createMedusaContainer();
      scope.register({
        [ContainerRegistrationKeys.PG_CONNECTION]: asValue(pg),
        [ContainerRegistrationKeys.QUERY]: asValue({
          graph: async () => ({ data: [{ seller_id: "attacker", member_id: "member_attacker" }] }),
        }),
      });
      const req = {
        auth_context: { actor_id: "member_attacker" },
        seller_context: { seller_id: "attacker" },
        headers: { "x-seller-id": "victim" },
        params: { id: "hold" },
        scope,
      };
      await expect(handler(req as any, {} as any)).rejects.toMatchObject({
        message: expect.stringContaining("Not authorized"),
      });
    },
  );
});
