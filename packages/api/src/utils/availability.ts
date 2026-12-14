import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AVAILABILITY_MODULE } from "../modules/availability"

export type AvailabilityState = "green" | "yellow" | "red"

const severity: Record<AvailabilityState, number> = {
  green: 0,
  yellow: 1,
  red: 2,
}

export const AVAILABILITY_DEFAULTS = {
  greenDays: 30,
  yellowDays: 10,
}

function positiveDays(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function availabilityPolicy(now = new Date()) {
  const greenDays = positiveDays(
    process.env.AVAILABILITY_GREEN_DAYS,
    AVAILABILITY_DEFAULTS.greenDays
  )
  const yellowDays = positiveDays(
    process.env.AVAILABILITY_YELLOW_DAYS,
    AVAILABILITY_DEFAULTS.yellowDays
  )
  const yellowAt = new Date(now.getTime() - greenDays * 86400000)
  const redAt = new Date(now.getTime() - (greenDays + yellowDays) * 86400000)
  return { greenDays, yellowDays, yellowAt, redAt }
}

export function availabilityState(
  lastConfirmedAt: Date | string | null | undefined,
  now = new Date()
): AvailabilityState {
  if (!lastConfirmedAt) return "red"
  const confirmed = new Date(lastConfirmedAt)
  if (Number.isNaN(confirmed.getTime())) return "red"
  const { yellowAt, redAt } = availabilityPolicy(now)
  if (confirmed <= redAt) return "red"
  if (confirmed <= yellowAt) return "yellow"
  return "green"
}

export function availabilityPayload(
  row: any,
  now = new Date()
): {
  state: AvailabilityState
  last_confirmed_at: string | null
  report_count: number
} {
  const lastConfirmedAt = row?.last_confirmed_at
    ? new Date(row.last_confirmed_at).toISOString()
    : null
  const timeState = availabilityState(row?.last_confirmed_at, now)
  const storedState: AvailabilityState =
    row?.status === "green" || row?.status === "yellow" || row?.status === "red"
      ? row.status
      : "red"
  // A buyer report can downgrade a fresh listing immediately. Owner
  // confirmation resets both status and timestamp back to green.
  const state =
    severity[storedState] > severity[timeState] ? storedState : timeState
  return {
    state,
    last_confirmed_at: lastConfirmedAt,
    report_count: Number(row?.report_count ?? 0),
  }
}

export async function listAvailabilityByOfferIds(
  container: any,
  offerIds: string[]
): Promise<Map<string, any>> {
  const result = new Map<string, any>()
  const ids = [...new Set(offerIds.filter(Boolean))]
  if (!ids.length) return result
  try {
    const service = container.resolve(AVAILABILITY_MODULE) as any
    const rows = await service.listOfferAvailabilities({ offer_id: ids })
    for (const row of rows || []) result.set(row.offer_id, row)
  } catch {
    // Public reads fail safe: missing availability data means unconfirmed,
    // never an accidental claim of live stock.
  }
  return result
}

export async function resolveOfferSellerId(
  container: any,
  offerId: string
): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "offer",
    fields: ["id", "seller_id"],
    filters: { id: offerId, deleted_at: null },
  })
  return data?.[0]?.seller_id ?? null
}