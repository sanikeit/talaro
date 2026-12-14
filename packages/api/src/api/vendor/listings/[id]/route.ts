import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { holdSellerContext } from "../../../../utils/hold-seller-context"
import { validateListingInput } from "../../../../utils/listing-input"
import { updateQuickListing } from "../service"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const body = req.body as Record<string, unknown>
  try {
    const input = validateListingInput(body)
    const result = await updateQuickListing(req.scope, sellerId, {
      ...input,
      product_id: req.params.id,
      offer_id: typeof body.offer_id === "string" ? body.offer_id : undefined,
    })
    res.json({ listing: result })
  } catch (err) {
    res.status(400).json({
      message: err instanceof Error ? err.message : "Could not update listing.",
    })
  }
}
