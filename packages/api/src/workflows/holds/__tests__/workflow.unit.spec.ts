import { createContainer, asValue } from "@medusajs/framework/awilix";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createHoldWorkflow } from "..";

const databaseSuite = process.env.HOLD_TEST_DATABASE_URL
  ? describe
  : describe.skip;
databaseSuite("real workflow compensation", () => {
  const { knex } = require("@medusajs/framework/mikro-orm/knex");
  let pg: any;
  beforeAll(async () => {
    pg = knex({ client: "pg", connection: process.env.HOLD_TEST_DATABASE_URL });
    await pg.raw(
      `CREATE TABLE stock_hold (id text primary key, offer_id text, seller_id text, buyer_phone text, buyer_name text, status text, token text, seller_token text, requested_at timestamptz, expires_at timestamptz, seller_action text, deleted_at timestamptz, updated_at timestamptz default now())`,
    );
  });
  afterAll(async () => {
    await pg.schema.dropTableIfExists("stock_hold");
    await pg.destroy();
  });
  test("second link failure compensates first link and hold", async () => {
    const container = createContainer();
    const create = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("link unavailable"));
    const dismiss = jest.fn().mockResolvedValue([]);
    container.register({
      [ContainerRegistrationKeys.PG_CONNECTION]: asValue(pg),
      [ContainerRegistrationKeys.QUERY]: asValue({
        graph: async () => ({
          data: [
            {
              id: "offer_test",
              seller_id: "seller_test",
              seller: { status: "open" },
              product: { status: "published" },
              prices: [{ amount: 50, currency_code: "inr" }],
            },
          ],
        }),
      }),
      [ContainerRegistrationKeys.LINK]: asValue({ create, dismiss }),
    });
    const execution = await createHoldWorkflow(container as any).run({
      throwOnError: false,
      input: {
        offer_id: "offer_test",
        buyer_phone: "+919876543210",
        buyer_name: "Buyer",
      },
    });
    expect(execution.errors[0].error).toMatchObject({
      message: "link unavailable",
    });
    expect(execution.errors).toHaveLength(1);
    expect(create).toHaveBeenCalledTimes(2);
    expect(dismiss).toHaveBeenCalledWith([
      {
        offer: { offer_id: "offer_test" },
        seller_hold: { stock_hold_id: expect.any(String) },
      },
    ]);
    expect(await pg("stock_hold")).toHaveLength(0);
  });
});
