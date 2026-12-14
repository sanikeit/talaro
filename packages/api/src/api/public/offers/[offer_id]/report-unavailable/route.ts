import { createHash } from "crypto"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AVAILABILITY_MODULE } from "../../../../../modules/availability"
import { getClientIp } from "../../../../../utils/rate-limiter"
import {
  availabilityState,
  resolveOfferSellerId,
} from "../../../../../utils/availability"

export const POST = async (
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const offerId = req.params.offer_id
  if (!offerId) {
    res.status(400).json({ message: "Offer is required." })
    return
  }

  const sellerId = await resolveOfferSellerId(req.scope, offerId)
  if (!sellerId) {
    res.status(404).json({ message: "Offer not found." })
    return
  }

  const body = req.body as Record<string, unknown> | undefined
  const reason =
    typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : null
  const reporterFingerprint = createHash("sha256")
    .update(`${getClientIp(req)}:${offerId}`)
    .digest("hex")

  const service = req.scope.resolve(AVAILABILITY_MODULE) as any
  const now = new Date()
  const [existing] = await service.listOfferAvailabilities({ offer_id: offerId })

  // A fresh owner confirmation resets the lifecycle. Reports against an already
  // yellow/red listing are recorded without making the state worse.
  if (!existing) {
    await service.createOfferAvailabilities([
      {
        offer_id: offerId,
        seller_id: sellerId,
        last_confirmed_at: now,
        status: "yellow",
      },
    ])
  } else {
    await service.updateOfferAvailabilities([
      {
        id: existing.id,
        status:
          availabilityState(existing.last_confirmed_at, now) === "green"
            ? "yellow"
            : existing.status,
        report_count: Number(existing.report_count ?? 0) + 1,
        last_reported_at: now,
      },
    ])
  }

  await service.createAvailabilityReports([
    {
      offer_id: offerId,
      seller_id: sellerId,
      reason,
      reporter_fingerprint: reporterFingerprint,
      status: "open",
    },
  ])

  const [availability] = await service.listOfferAvailabilities({ offer_id: offerId })
  res.status(201).json({
    reported: true,
    availability: {
      state: availability?.status ?? "yellow",
      last_confirmed_at: availability?.last_confirmed_at ?? null,
    },
  })
}