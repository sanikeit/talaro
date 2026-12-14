import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AVAILABILITY_MODULE } from "../../../modules/availability"
import { holdSellerContext } from "../../../utils/hold-seller-context"
import { availabilityPayload, resolveOfferSellerId } from "../../../utils/availability"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const service = req.scope.resolve(AVAILABILITY_MODULE) as any
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: offers }, availabilityResult] = await Promise.all([
    query.graph({
      entity: "offer",
      fields: ["id", "sku", "metadata", "product.title"],
      filters: { seller_id: sellerId, deleted_at: null },
    }),
    // A deployment that is starting before its module migration completes
    // should still let a seller see their catalog. The listing is shown as
    // unconfirmed until the availability table becomes available.
    service
      .listOfferAvailabilities({ seller_id: sellerId })
      .catch((error: unknown) => {
        console.error("[vendor availability] Could not load availability records:", error)
        return []
      }),
  ])
  const rows = availabilityResult || []
  const talaroOffers = (offers || []).filter(
    (offer: any) => offer?.metadata?.talaro_listing === true
  )
  const byOffer = new Map<string, any>((rows || []).map((row: any) => [row.offer_id, row]))
  const now = new Date()
  res.json({
    availability: talaroOffers.map((offer: any) => {
      const row = byOffer.get(offer.id)
      const payload = row
        ? availabilityPayload(row, now)
        : {
            state: "red" as const,
            last_confirmed_at: null,
            report_count: 0,
          }
      return {
        offer_id: offer.id,
        title: offer.product?.title || offer.sku || offer.id,
        ...payload,
      }
    }),
  })
}

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const body = req.body as Record<string, unknown> | undefined
  const offerId = typeof body?.offer_id === "string" ? body.offer_id.trim() : ""
  if (!offerId) {
    res.status(400).json({ message: "Field 'offer_id' is required." })
    return
  }

  const actualSellerId = await resolveOfferSellerId(req.scope, offerId)
  if (!actualSellerId || actualSellerId !== sellerId) {
    res.status(404).json({ message: "Offer not found." })
    return
  }

  const service = req.scope.resolve(AVAILABILITY_MODULE) as any
  const now = new Date()
  const [existing] = await service.listOfferAvailabilities({ offer_id: offerId })
  let row: any

  if (existing) {
    ;[row] = await service.updateOfferAvailabilities([
      {
        id: existing.id,
        last_confirmed_at: now,
        status: "green",
        report_count: 0,
        last_reported_at: null,
      },
    ])
  } else {
    ;[row] = await service.createOfferAvailabilities([
      {
        offer_id: offerId,
        seller_id: sellerId,
        last_confirmed_at: now,
        status: "green",
      },
    ])
  }

  const openReports = await service.listAvailabilityReports({
    offer_id: offerId,
    status: "open",
  })
  if (openReports?.length) {
    await service.updateAvailabilityReports(
      openReports.map((report: any) => ({
        id: report.id,
        status: "resolved",
        resolved_at: now,
      }))
    )
  }

  res.json({
    availability: {
      offer_id: offerId,
      ...availabilityPayload(row),
    },
  })
}
