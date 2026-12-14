import { MedusaContainer } from "@medusajs/framework/types"
import { AVAILABILITY_MODULE } from "../modules/availability"
import { availabilityState } from "../utils/availability"

/**
 * Persists the simple availability timeline:
 * green -> yellow after the confirmation deadline -> red after the grace period.
 * Red means unconfirmed, never out of stock. Safe to run repeatedly.
 */
export async function refreshAvailabilityStates(
  container: MedusaContainer,
  now = new Date()
): Promise<number> {
  const service = container.resolve(AVAILABILITY_MODULE) as any
  const rows = await service.listOfferAvailabilities({})
  let changed = 0

  for (const row of rows || []) {
    const next = availabilityState(row.last_confirmed_at, now)
    if (row.status === next) continue
    await service.updateOfferAvailabilities([{ id: row.id, status: next }])
    changed += 1
  }

  return changed
}

export default async function availabilityFreshnessJob(
  container: MedusaContainer
) {
  const changed = await refreshAvailabilityStates(container)
  if (changed > 0) {
    console.log(
      `[availability-freshness] Updated ${changed} availability state(s).`
    )
  }
}

export const config = {
  name: "availability-freshness",
  schedule: "0 * * * *",
}