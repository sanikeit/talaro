import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { issueSellerInviteWorkflow } from "../../../workflows/seller/issue-seller-invite";

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const sellerId = (req as any).seller_context?.seller_id;
  if (!sellerId)
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Seller context required.",
    );
  const { result: invite } = await issueSellerInviteWorkflow(req.scope).run({
    input: { sellerId },
  });
  res
    .status(201)
    .json({
      invite: {
        id: invite.id,
        code: invite.code,
        expires_at: invite.expires_at,
      },
    });
};
