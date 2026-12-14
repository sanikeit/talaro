import {
  categoryTemplate,
  type ListingAttributeKey,
} from "../../../utils/listing-catalog"

export type AdminListingInput = {
  title: string
  category_id: string
  description: string | null
  image_url: string | null
  attributes: Record<string, string>
}

function text(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

/**
 * Only public catalog fields are accepted from an admin request. Seller
 * ownership, price, stock and availability are deliberately ignored.
 */
export function validateAdminListingInput(body: any): AdminListingInput {
  const title = text(body?.title, 200)
  if (!title) throw new Error("Product name is required.")

  const template = categoryTemplate(body?.category_id)
  const description = text(body?.description, 5000) || null
  const imageUrl = text(body?.image_url, 2000)
  if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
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

  return {
    title,
    category_id: template.id,
    description,
    image_url: imageUrl || null,
    attributes,
  }
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {}
}

/** Merge Talaro's public fields while preserving every existing key. */
export function mergePublicListingMetadata(
  existing: unknown,
  input: Pick<AdminListingInput, "category_id" | "attributes">
) {
  return {
    ...object(existing),
    talaro_listing: true,
    talaro_category: input.category_id,
    talaro_attributes: input.attributes,
  }
}

export function mergeOfferPublicMetadata(
  existing: unknown,
  input: Pick<AdminListingInput, "category_id" | "attributes">
) {
  return mergePublicListingMetadata(existing, input)
}