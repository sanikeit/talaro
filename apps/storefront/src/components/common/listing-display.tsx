export type PriceMode = "fixed" | "negotiable" | "starting_from" | "on_request"

export type ListingSummary = {
  category?: { id: string; label: string } | null
  attributes?: Record<string, string>
  price_mode?: PriceMode
  price_amount?: number | null
}

export function formatListingPrice(
  amount: number | null | undefined,
  mode: PriceMode = "on_request"
): string {
  if (mode === "on_request" || amount === null || amount === undefined) {
    return "Price on request"
  }
  const formatted = `₹${amount.toLocaleString("en-IN")}`
  if (mode === "negotiable") return `${formatted} · Negotiable`
  if (mode === "starting_from") return `From ${formatted}`
  return formatted
}

const ATTRIBUTE_LABELS: Record<string, string> = {
  brand: "Brand",
  model: "Model",
  material: "Material",
  power: "Power",
  size: "Size",
  color: "Color",
  dimensions: "Dimensions",
  weight: "Weight",
  capacity: "Capacity",
  warranty: "Warranty",
  compatibility: "Compatibility",
  voltage: "Voltage",
  unit: "Unit",
  quantity: "Pack size",
  condition: "Condition",
}

export function ListingAttributes({
  attributes,
  limit = 4,
}: {
  attributes?: Record<string, string>
  limit?: number
}) {
  const entries = Object.entries(attributes || {})
    .filter(([, value]) => Boolean(value))
    .slice(0, limit)

  if (!entries.length) return null

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-secondary">
      {entries.map(([key, value]) => (
        <span
          key={key}
          className="rounded-pill border border-border bg-component-primary px-2 py-0.5"
        >
          <span className="font-medium text-ink">{ATTRIBUTE_LABELS[key] || key}:</span>{" "}
          {value}
        </span>
      ))}
    </div>
  )
}