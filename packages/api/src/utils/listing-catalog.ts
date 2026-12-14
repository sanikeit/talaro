export type PriceMode = "fixed" | "negotiable" | "starting_from" | "on_request"

export type ListingAttributeKey =
  | "brand"
  | "model"
  | "material"
  | "power"
  | "size"
  | "color"
  | "dimensions"
  | "weight"
  | "capacity"
  | "warranty"
  | "compatibility"
  | "voltage"
  | "unit"
  | "quantity"
  | "condition"

export type CategoryTemplate = {
  id: string
  label: string
  attributes: ListingAttributeKey[]
}

export const UNIVERSAL_LISTING_FIELDS = [
  "title",
  "category",
  "image",
  "description",
] as const

export const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  {
    id: "general",
    label: "General",
    attributes: ["brand", "model", "condition"],
  },
  {
    id: "tools-hardware",
    label: "Tools & Hardware",
    attributes: [
      "brand",
      "model",
      "material",
      "power",
      "size",
      "voltage",
      "warranty",
      "unit",
    ],
  },
  {
    id: "construction",
    label: "Construction & Building Materials",
    attributes: [
      "brand",
      "material",
      "size",
      "dimensions",
      "weight",
      "quantity",
      "unit",
    ],
  },
  {
    id: "electrical-plumbing",
    label: "Electrical & Plumbing",
    attributes: [
      "brand",
      "model",
      "material",
      "power",
      "size",
      "voltage",
      "warranty",
    ],
  },
  {
    id: "appliances-electronics",
    label: "Appliances & Electronics",
    attributes: [
      "brand",
      "model",
      "power",
      "capacity",
      "warranty",
      "color",
      "condition",
    ],
  },
  {
    id: "clothing-footwear",
    label: "Clothing & Footwear",
    attributes: ["brand", "size", "color", "material", "condition"],
  },
  {
    id: "auto-parts",
    label: "Auto & Two-wheeler Parts",
    attributes: ["brand", "model", "compatibility", "condition", "warranty"],
  },
  {
    id: "grocery-essentials",
    label: "Grocery & Essentials",
    attributes: ["brand", "quantity", "unit", "weight", "capacity"],
  },
]

export const ATTRIBUTE_LABELS: Record<ListingAttributeKey, string> = {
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
  quantity: "Quantity / Pack size",
  condition: "Condition",
}

export function categoryTemplate(id: string | null | undefined): CategoryTemplate {
  return (
    CATEGORY_TEMPLATES.find((template) => template.id === id) ??
    CATEGORY_TEMPLATES[0]
  )
}

export function normalizePriceMode(value: unknown): PriceMode {
  return value === "fixed" ||
    value === "negotiable" ||
    value === "starting_from" ||
    value === "on_request"
    ? value
    : "on_request"
}

export function formatListingPrice(
  amount: number | null | undefined,
  mode: PriceMode
): string {
  if (mode === "on_request" || amount === null || amount === undefined) {
    return "Price on request"
  }
  const formatted = `₹${amount.toLocaleString("en-IN")}`
  if (mode === "negotiable") return `${formatted} · Negotiable`
  if (mode === "starting_from") return `From ${formatted}`
  return formatted
}

export function publicListingMetadata(metadata: any) {
  const categoryId =
    typeof metadata?.talaro_category === "string"
      ? metadata.talaro_category
      : "general"
  const attributes =
    metadata?.talaro_attributes && typeof metadata.talaro_attributes === "object"
      ? metadata.talaro_attributes
      : {}
  const priceMode = normalizePriceMode(metadata?.price_mode)
  const priceAmount =
    typeof metadata?.price_amount === "number"
      ? metadata.price_amount
      : null
  const thumbnail =
    typeof metadata?.talaro_thumbnail === "string" &&
    metadata.talaro_thumbnail
      ? metadata.talaro_thumbnail
      : null
  return {
    category: categoryTemplate(categoryId),
    attributes,
    thumbnail,
    price_mode: priceMode,
    price_amount: priceAmount,
  }
}

