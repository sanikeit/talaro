import { MedusaRequest } from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";

/** A store-selection header is not proof of membership. */
export async function holdSellerContext(req: MedusaRequest): Promise<string> {
  const memberId = (req as any).auth_context?.actor_id;
  const sellerId = (req as any).seller_context?.seller_id;
  if (!memberId || typeof sellerId !== "string") {
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Seller context required.",
    );
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "seller_member",
    fields: ["seller_id", "member_id"],
    filters: { member_id: memberId, seller_id: sellerId },
  });
  if (!data.length)
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Seller membership required.",
    );
  return sellerId;
}
