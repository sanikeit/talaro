import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { CATALOG_IMPORT_MODULE } from "../modules/catalog-import"

const DEFAULT_RETENTION_DAYS = Number(
  process.env.CATALOG_STORAGE_RETENTION_DAYS || 30
)
const BATCH_SIZE = 100

function cutoffDate(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

function providerFor(container: any) {
  const fileModule = container.resolve(Modules.FILE) as any
  const provider =
    typeof fileModule?.getProvider === "function"
      ? fileModule.getProvider()
      : fileModule
  return provider?.delete ? provider : null
}

/**
 * Deletes old discarded drafts and orphaned image assets. Source records are
 * retained as provenance; only their duplicated raw payload is removed after
 * the retention window. Never touches images used by imported/published
 * drafts or any live product.
 */
export async function cleanupCatalogStorage(
  container: MedusaContainer,
  retentionDays = DEFAULT_RETENTION_DAYS
): Promise<{ drafts: number; sourceRecords: number; assets: number }> {
  const service = container.resolve(CATALOG_IMPORT_MODULE) as any
  const provider = providerFor(container)
  const cutoff = cutoffDate(retentionDays)
  const result = { drafts: 0, sourceRecords: 0, assets: 0 }

  // Imported drafts are provenance for live products and must not be
  // deleted. Only abandoned seller drafts are safe to remove.
  const drafts = await service.listImportDrafts(
    { status: "discarded", created_at: { $lte: cutoff } },
    { take: BATCH_SIZE }
  )
  for (const draft of drafts || []) {
    await service.deleteImportDrafts([draft.id])
    result.drafts += 1
  }

  const sources = await service.listSourceRecords(
    { created_at: { $lte: cutoff } },
    { take: BATCH_SIZE }
  )
  for (const source of sources || []) {
    if (source.raw_text) {
      await service.updateSourceRecords([
        { id: source.id, raw_text: null },
      ])
      result.sourceRecords += 1
    }
  }

  if (!provider) return result

  const assets = await service.listImageAssets(
    { created_at: { $lte: cutoff } },
    { take: BATCH_SIZE }
  )
  if (!assets?.length) return result

  const liveDrafts = await service.listImportDrafts(
    { image_asset_id: assets.map((asset: any) => asset.id) },
    { take: BATCH_SIZE * 4 }
  )
  const referenced = new Set(
    (liveDrafts || [])
      .map((draft: any) => draft.image_asset_id)
      .filter(Boolean)
  )

  // Imported products can outlive their draft, so check live product
  // metadata for the asset's full/card URLs before deleting anything.
  let usedUrls = new Set<string>()
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as any
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["metadata", "thumbnail"],
      filters: { deleted_at: null },
    })
    for (const product of products || []) {
      const metadata = product?.metadata || {}
      if (typeof metadata.talaro_thumbnail === "string") {
        usedUrls.add(metadata.talaro_thumbnail)
      }
      if (typeof product?.thumbnail === "string") {
        usedUrls.add(product.thumbnail)
      }
    }
  } catch {
    // If live products cannot be checked, keep every asset rather than risk
    // removing an image a buyer can see.
    return result
  }

  for (const asset of assets) {
    if (referenced.has(asset.id)) continue
    if (usedUrls.has(asset.image_url) || usedUrls.has(asset.thumbnail_url)) {
      continue
    }
    const fileKeys = [asset.image_file_key, asset.thumbnail_file_key].filter(
      (key): key is string => Boolean(key)
    )
    if (fileKeys.length) {
      await provider.delete(fileKeys.map((fileKey) => ({ fileKey })))
    }
    await service.deleteImageAssets([asset.id])
    result.assets += 1
  }

  return result
}

export default async function catalogStorageCleanupJob(
  container: MedusaContainer
) {
  const result = await cleanupCatalogStorage(container)
  if (result.drafts || result.sourceRecords || result.assets) {
    console.log(
      `[catalog-storage-cleanup] drafts=${result.drafts} sourceRecords=${result.sourceRecords} assets=${result.assets}`
    )
  }
}

export const config = {
  name: "catalog-storage-cleanup",
  schedule: "0 3 * * *",
}