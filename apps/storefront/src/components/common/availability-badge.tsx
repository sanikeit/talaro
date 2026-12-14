"use client"

import { AlertTriangle, BadgeCheck, HelpCircle } from "lucide-react"

export type AvailabilityState = "green" | "yellow" | "red"

const labels = {
  green: "Availability confirmed",
  yellow: "May be available",
  red: "Availability unconfirmed",
} as const

const classes = {
  green: "bg-verified-bg text-verified",
  yellow: "bg-stale-bg text-stale",
  red: "bg-component-primary text-ink-secondary border border-border",
} as const

export function AvailabilityBadge({
  state,
  lastConfirmedAt,
}: {
  state?: AvailabilityState
  lastConfirmedAt?: string | null
}) {
  const safeState: AvailabilityState = state || "red"
  const Icon =
    safeState === "green"
      ? BadgeCheck
      : safeState === "yellow"
        ? AlertTriangle
        : HelpCircle

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[11px] font-semibold ${classes[safeState]}`}
      title={lastConfirmedAt ? `Last confirmed ${new Date(lastConfirmedAt).toLocaleDateString("en-IN")}` : undefined}
    >
      <Icon size={12} aria-hidden="true" />
      {labels[safeState]}
    </span>
  )
}

export function AvailabilityReportButton({
  offerId,
  onReported,
}: {
  offerId: string
  onReported?: () => void
}) {
  const report = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000"
      const res = await fetch(`${apiUrl}/public/offers/${offerId}/report-unavailable`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Buyer could not find this product" }),
      })
      if (res.ok) onReported?.()
    } catch {
      // Reporting is best-effort; the buyer can still contact the shop.
    }
  }

  return (
    <button
      type="button"
      onClick={report}
      className="text-xs font-medium text-ink-secondary underline underline-offset-2 hover:text-ink"
    >
      Couldn&apos;t find this product?
    </button>
  )
}