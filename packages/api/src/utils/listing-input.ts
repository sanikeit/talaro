import {
  categoryTemplate,
  normalizePriceMode,
  type ListingAttributeKey,
  type PriceMode,
} from "./listing-catalog"

const HTTP_URL = /^https?:\/\//i

export type QuickListingInput = {
  title: string
  category_id: string
  description: string | null
  image_url: string | null
  thumbnail_url?: string | null
  attributes: Record<string, string>
  price_mode: PriceMode
  price_amount: number | null
}

function text(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

/**
 * Turns the deliberately small, category-aware listing form into a safe
 * backend payload. Unknown attributes are ignored rather than exposing a
 * large generic e-commerce form.
 */
export function validateListingInput(body: any): QuickListingInput {
  const title = text(body?.title, 200)
  if (!title) throw new Error("Product name is required.")

  const template = categoryTemplate(body?.category_id)
  const categoryId = template.id

  const description = text(body?.description, 5000) || null
  const imageUrlRaw = text(body?.image_url, 2000)
  if (imageUrlRaw && !HTTP_URL.test(imageUrlRaw)) {
    throw new Error("Image URL must start with http:// or https://.")
  }

  const allowed = new Set(template.attributes)
  const attributes: Record<string, string> = {}
  if (body?.attributes && typeof body.attributes === "object") {
    for (const [key, raw] of Object.entries(body.attributes)) {
      if (!allowed.has(key as ListingAttributeKey)) continue
      const value = text(raw, 200)
      if (value) attributes[key] = value
    }
  }

  const priceMode = normalizePriceMode(body?.price_mode)
  let priceAmount: number | null = null
  if (
    body?.price_amount !== undefined &&
    body?.price_amount !== null &&
    body?.price_amount !== ""
  ) {
    const parsed = Number(body.price_amount)
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new Error("Price must be a valid positive number.")
    }
    priceAmount = parsed
  }

  if (priceMode !== "on_request" && priceAmount === null) {
    throw new Error("Enter a price or choose Price on request.")
  }
  if (priceMode === "on_request") priceAmount = null

  return {
    title,
    category_id: categoryId,
    description,
    image_url: imageUrlRaw || null,
    thumbnail_url:
      typeof body?.thumbnail_url === "string" && body.thumbnail_url.trim()
        ? body.thumbnail_url.trim().slice(0, 2000)
        : null,
    attributes,
    price_mode: priceMode,
    price_amount: priceAmount,
  }
}

export function listingMetadata(input: QuickListingInput) {
  return {
    talaro_listing: true,
    talaro_category: input.category_id,
    talaro_attributes: input.attributes,
    talaro_thumbnail: input.thumbnail_url ?? null,
    price_mode: input.price_mode,
    price_amount: input.price_amount,
  }
}
