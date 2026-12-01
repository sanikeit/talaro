import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { transitionHoldWorkflow } from "../../../../../workflows/holds";
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const { result } = await transitionHoldWorkflow(req.scope).run({
    input: {
      token: req.params.token,
      action: "cancel",
      reason: (req.body as any)?.reason,
    },
  });
  res.json({ success: true, status: result.status });
};
