import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { updateOffersWorkflow } from "@mercurjs/core/workflows"
import { resolveListingCategoryId } from "../../vendor/listings/service"
import { LISTING_MODERATION_MODULE } from "../../../modules/listing-moderation"
import {
  mergeOfferPublicMetadata,
  mergePublicListingMetadata,
  validateAdminListingInput,
} from "./moderation-validation"

export type AdminListingRow = {
  product_id: string
  offer_id: string
  seller_id: string
  seller_name: string
  title: string
  description: string | null
  image_url: string | null
  status: string
  category_id: string
  attributes: Record<string, string>
  price_mode: string
  price_amount: number | null
  price_display_amount: number | null
  currency: string
  created_at: string | null
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {}
}

function text(value: unknown, max = 200): string | null {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : null
}

function listingRow(offer: any): AdminListingRow | null {
  const product = offer?.product
  const seller = offer?.seller
  if (!product?.id || !seller?.id || !offer?.id) return null
  const metadata = object(offer.metadata ?? product.metadata)
  const price = Array.isArray(offer.prices)
    ? offer.prices.find(
        (entry: any) => entry?.currency_code?.toLowerCase() === "inr"
      )
    : null
  return {
    product_id: product.id,
    offer_id: offer.id,
    seller_id: seller.id,
    seller_name: seller.name || seller.handle || seller.id,
    title: product.title || "",
    description: product.description || null,
    image_url: product.thumbnail || null,
    status: product.status || "draft",
    category_id:
      typeof metadata.talaro_category === "string"
        ? metadata.talaro_category
        : "general",
    attributes: object(metadata.talaro_attributes),
    price_mode:
      typeof metadata.price_mode === "string"
        ? metadata.price_mode
        : "on_request",
    price_amount:
      typeof metadata.price_amount === "number"
        ? metadata.price_amount
        : null,
    price_display_amount: typeof price?.amount === "number" ? price.amount : null,
    currency: "inr",
    created_at: product.created_at || offer.created_at || null,
  }
}

const LISTING_FIELDS = [
  "id",
  "metadata",
  "created_at",
  "prices.amount",
  "prices.currency_code",
  "product.id",
  "product.title",
  "product.description",
  "product.thumbnail",
  "product.status",
  "product.metadata",
  "product.created_at",
  "product.deleted_at",
  "seller.id",
  "seller.name",
  "seller.handle",
]

export async function listAdminListings(
  container: any,
  filters: { q?: string; status?: string } = {}
): Promise<AdminListingRow[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: offers } = await query.graph({
    entity: "offer",
    fields: LISTING_FIELDS,
    filters: { deleted_at: null },
  })

  const q = filters.q?.trim().toLowerCase()
  const rows = (offers || [])
    .map(listingRow)
    .filter((row: AdminListingRow | null): row is AdminListingRow =>
      Boolean(row)
    )
    .filter(
      (row: AdminListingRow) =>
        !filters.status ||
        filters.status === "all" ||
        row.status === filters.status
    )
    .filter(
      (row: AdminListingRow) =>
        !q ||
        row.title.toLowerCase().includes(q) ||
        row.seller_name.toLowerCase().includes(q)
    )
    .sort((a: AdminListingRow, b: AdminListingRow) => {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0
      return bTime - aTime
    })

  return rows
}

/**
 * A shared product can have several seller offers. Keep one row per seller
 * offer so the admin can see each seller's commercial terms without changing
 * them; public edits apply to the shared product and all its offers.
 */
export function uniqueAdminListingRows(rows: AdminListingRow[]) {
  const seen = new Set<string>()
  return rows.filter((row) => {
    if (seen.has(row.offer_id)) return false
    seen.add(row.offer_id)
    return true
  })
}

export async function getAdminListing(container: any, productId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: offers } = await query.graph({
    entity: "offer",
    fields: LISTING_FIELDS,
    filters: { product_id: productId, deleted_at: null },
  })
  const rows = (offers || [])
    .map(listingRow)
    .filter((row: AdminListingRow | null): row is AdminListingRow =>
      Boolean(row)
    )
  if (!rows.length) return null
  return { listing: rows[0], offers: rows }
}

export async function moderateAdminListing(
  container: any,
  productId: string,
  body: any,
  adminId: string
) {
  const current = await getAdminListing(container, productId)
  if (!current) throw new Error("Listing not found.")

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "description", "thumbnail", "status", "metadata"],
    filters: { id: productId },
  })
  const product = products?.[0]
  if (!product) throw new Error("Listing not found.")

  const input = validateAdminListingInput(body)
  const status =
    body?.status === "published" || body?.status === "draft"
      ? body.status
      : undefined
  const reason = text(body?.reason, 500)
  if (status === "draft" && !reason) {
    throw new Error("A moderation reason is required when hiding a listing.")
  }

  const productMetadata = mergePublicListingMetadata(product.metadata, input)
  const categoryId = await resolveListingCategoryId(container, input.category_id)
  const before = {
    title: product.title,
    description: product.description,
    image_url: product.thumbnail,
    status: product.status,
    category_id: current.listing.category_id,
    attributes: current.listing.attributes,
  }

  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: productId },
      update: {
        title: input.title,
        description: input.description,
        thumbnail: input.image_url,
        metadata: productMetadata,
        category_ids: categoryId ? [categoryId] : [],
        ...(status ? { status } : {}),
      },
    },
  })

  // Public storefront reads offer metadata first. Update every offer's
  // public fields while preserving its seller price mode/amount and any
  // other seller-owned metadata.
  const { data: offers } = await query.graph({
    entity: "offer",
    fields: ["id", "metadata", "seller_id"],
    filters: { product_id: productId, deleted_at: null },
  })
  for (const offer of offers || []) {
    await updateOffersWorkflow(container).run({
      input: {
        offers: [
          {
            id: offer.id,
            metadata: mergeOfferPublicMetadata(offer.metadata, input),
          },
        ],
      },
    })
  }

  const moderation = container.resolve(LISTING_MODERATION_MODULE) as any
  const after = {
    title: input.title,
    description: input.description,
    image_url: input.image_url,
    status: status ?? product.status,
    category_id: input.category_id,
    attributes: input.attributes,
  }
  const [audit] = await moderation.createListingModerationActions([
    {
      product_id: productId,
      seller_id: current.listing.seller_id,
      admin_id: adminId,
      action: status
        ? status === "published"
          ? "publish"
          : "unpublish"
        : "update",
      reason,
      before_data: before,
      after_data: after,
    },
  ])

  return {
    listing: (await getAdminListing(container, productId))?.listing,
    audit,
  }
}

export async function listModerationActions(container: any, productId: string) {
  const moderation = container.resolve(LISTING_MODERATION_MODULE) as any
  return moderation.listListingModerationActions(
    { product_id: productId },
    { order: { created_at: "DESC" }, take: 50 }
  )
}