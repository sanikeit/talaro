import { CATALOG_IMPORT_MODULE } from "../../../modules/catalog-import"
import { validateListingInput, type QuickListingInput } from "../../../utils/listing-input"
import {
  crawlProductPage,
  formatScrapedListing,
  scrapeProductHtml,
} from "../../../utils/listing-scraper"
import { formatWithSmallModel } from "../../../utils/listing-formatter"
import { mirrorRemoteImage } from "../../../utils/image-mirror"
import { createQuickListing } from "./service"

function isTalaroHostedUrl(rawUrl: string): boolean {
  const configured =
    process.env.FILE_BACKEND_URL?.trim() ||
    (process.env.RAILWAY_PUBLIC_DOMAIN
      ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}/static`
      : process.env.NODE_ENV === "production"
        ? "https://talaro-production.up.railway.app/static"
        : "http://localhost:9000/static")
  return rawUrl === configured || rawUrl.startsWith(`${configured.replace(/\/+$/, "")}/`)
}

function importService(container: any) {
  return container.resolve(CATALOG_IMPORT_MODULE) as any
}

export async function importListingFromUrl(
  container: any,
  sellerId: string,
  rawUrl: string
) {
  const { url, html, contentType } = await crawlProductPage(rawUrl)
  const page = scrapeProductHtml(html, url)
  const fallback = formatScrapedListing(page, url)
  const formatted = await formatWithSmallModel(page, url, fallback)
  const listing = formatted.listing
  const service = importService(container)

  const [sourceRecord] = await service.createSourceRecords([
    {
      seller_id: sellerId,
      source_url: listing.source_url,
      source_host: listing.source_host,
      source_hash: listing.source_hash,
      content_type: contentType,
      extractor: formatted.extractor,
      raw_text: listing.raw_text,
      parsed: {
        title: listing.title,
        category_id: listing.category_id,
        attributes: listing.attributes,
        price_mode: listing.price_mode,
        price_amount: listing.price_amount,
        image_url: listing.image_url,
        source_price_text: listing.source_price_text,
        source_currency: listing.source_currency,
      },
      warnings: listing.warnings,
    },
  ])

  const [draft] = await service.createImportDrafts([
    {
      seller_id: sellerId,
      source_url: listing.source_url,
      source_host: listing.source_host,
      source_hash: listing.source_hash,
      status: "draft",
      title: listing.title,
      category_id: listing.category_id,
      description: listing.description,
      image_url: listing.image_url,
      source_image_url: listing.image_url,
      source_record_id: sourceRecord.id,
      attributes: listing.attributes,
      price_mode: listing.price_mode,
      price_amount: listing.price_amount,
      source_price_text: listing.source_price_text,
      source_currency: listing.source_currency,
      warnings: [
        ...listing.warnings,
        ...(formatted.warning ? [formatted.warning] : []),
      ],
    },
  ])

  return { draft, extractor: formatted.extractor }
}

export async function listImportDrafts(container: any, sellerId: string) {
  const service = importService(container)
  return service.listImportDrafts(
    { seller_id: sellerId, status: "draft" },
    { order: { created_at: "DESC" }, take: 20 }
  )
}

export async function approveImportDraft(
  container: any,
  sellerId: string,
  memberId: string,
  draftId: string,
  body: Record<string, unknown>
) {
  const service = importService(container)
  const draft = await service.retrieveImportDraft(draftId)
  if (!draft || draft.seller_id !== sellerId || draft.status !== "draft") {
    throw new Error("Import draft not found.")
  }

  const draftInput = validateListingInput({
    title: body.title ?? draft.title,
    category_id: body.category_id ?? draft.category_id,
    description: body.description ?? draft.description,
    image_url: body.image_url ?? draft.image_url,
    attributes: body.attributes ?? draft.attributes,
    price_mode: body.price_mode ?? draft.price_mode,
    price_amount:
      body.price_amount !== undefined ? body.price_amount : draft.price_amount,
  })

  // Import the image into Talaro-owned storage only after the seller has
  // approved the draft. Never publish a source hotlink.
  let imageUrl = draftInput.image_url
  let thumbnailUrl: string | null = null
  let imageAssetId: string | null = null
  if (imageUrl && !isTalaroHostedUrl(imageUrl)) {
    try {
      const mirrored = await mirrorRemoteImage(container, imageUrl)
      imageUrl = mirrored.url
      thumbnailUrl = mirrored.thumbnail_url
      imageAssetId = mirrored.asset_id
    } catch (error) {
      throw new Error(
        `Could not copy the product image to Talaro: ${
          error instanceof Error ? error.message : "unknown error"
        }. Replace or remove the image and try again.`
      )
    }
  }
  const input: QuickListingInput = {
    ...draftInput,
    image_url: imageUrl,
    thumbnail_url: thumbnailUrl,
  }

  const result = await createQuickListing(container, sellerId, memberId, input)
  await service.updateImportDrafts([
    {
      id: draft.id,
      status: "imported",
      title: input.title,
      category_id: input.category_id,
      description: input.description,
      image_url: input.image_url,
      thumbnail_url: input.thumbnail_url ?? null,
      image_asset_id: imageAssetId,
      source_image_url: draft.source_image_url || draft.image_url || null,
      attributes: input.attributes,
      price_mode: input.price_mode,
      price_amount: input.price_amount,
      created_product_id: result.product.id,
      created_offer_id: result.offer.id,
    },
  ])

  return { ...result, draft_id: draft.id }
}

export async function discardImportDraft(
  container: any,
  sellerId: string,
  draftId: string
) {
  const service = importService(container)
  const draft = await service.retrieveImportDraft(draftId)
  if (!draft || draft.seller_id !== sellerId || draft.status !== "draft") {
    throw new Error("Import draft not found.")
  }
  await service.updateImportDrafts([{ id: draft.id, status: "discarded" }])
}