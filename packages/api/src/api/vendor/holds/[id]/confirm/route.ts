import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { holdSellerContext } from "../../../../../utils/hold-seller-context";
import { transitionHoldWorkflow } from "../../../../../workflows/holds";
export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const seller_id = await holdSellerContext(req);
  const { result } = await transitionHoldWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      seller_id,
      action: "confirm",
      reason: (req.body as any)?.reason || (req.body as any)?.notes,
    },
  });
  res.json({ hold: result });
};
