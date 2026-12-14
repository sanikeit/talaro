import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { holdSellerContext } from "../../../utils/hold-seller-context"
import { createQuickListing } from "./service"
import { publicListingMetadata } from "../../../utils/listing-catalog"
import { validateListingInput } from "../../../utils/listing-input"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: offers } = await query.graph({
    entity: "offer",
    fields: [
      "id",
      "sku",
      "metadata",
      "product.id",
      "product.title",
      "product.description",
      "product.thumbnail",
      "product.status",
      "prices.amount",
      "prices.currency_code",
    ],
    filters: { seller_id: sellerId, deleted_at: null },
  })

  // Mercur's demo seed creates generic marketplace offers for development.
  // They are not Talaro connector listings and must not appear in a seller's
  // live catalog, where they would imply that the seller can publish them.
  const listings = (offers || [])
    .filter((offer: any) => offer?.metadata?.talaro_listing === true)
    .map((offer: any) => {
    const metadata = publicListingMetadata(offer.metadata)
    const displayPrice =
      metadata.price_mode === "on_request"
        ? null
        : offer.prices?.find(
            (p: any) => p.currency_code?.toLowerCase() === "inr"
          )?.amount ?? metadata.price_amount
    return {
      offer_id: offer.id,
      product_id: offer.product?.id,
      title: offer.product?.title || "",
      description: offer.product?.description || null,
      image_url: offer.product?.thumbnail || null,
      status: offer.product?.status || "draft",
      category: metadata.category,
      attributes: metadata.attributes,
      price_mode: metadata.price_mode,
      price_amount: metadata.price_amount,
      display_price_amount: displayPrice,
    }
    })

  res.json({ listings })
}

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const memberId = (req as any).auth_context?.actor_id
  if (!memberId) {
    res.status(401).json({ message: "Seller member context required." })
    return
  }

  try {
    const input = validateListingInput(req.body)
    const result = await createQuickListing(req.scope, sellerId, memberId, input)
    res.status(201).json({ listing: result })
  } catch (err) {
    res.status(400).json({
      message: err instanceof Error ? err.message : "Could not create listing.",
    })
  }
}
