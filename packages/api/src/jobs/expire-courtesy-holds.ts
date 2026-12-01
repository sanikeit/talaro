import { MedusaContainer } from "@medusajs/framework/types";
import { SELLER_HOLD_MODULE } from "../modules/seller-hold";
import { transitionHoldWorkflow } from "../workflows/holds";
export default async function expireCourtesyHolds(container: MedusaContainer) {
  const holds = await (
    container.resolve(SELLER_HOLD_MODULE) as any
  ).listStockHolds({
    status: ["requested", "confirmed"],
    expires_at: { $lte: new Date() },
  });
  for (const hold of holds)
    await transitionHoldWorkflow(container).run({
      input: { id: hold.id, action: "expire" },
    });
}
export const config = {
  name: "expire-courtesy-holds",
  schedule: "*/15 * * * *",
};
