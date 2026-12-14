import { createHash } from "node:crypto"
import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import { Modules } from "@medusajs/framework/utils"
import sharp from "sharp"
import { CATALOG_IMPORT_MODULE } from "../modules/catalog-import"
import { normalizeImportUrl } from "./listing-scraper"

const MAX_IMAGE_BYTES = 5_000_000
const IMAGE_TIMEOUT_MS = 12_000
const MAX_REDIRECTS = 3
const FULL_MAX_EDGE = 1600
const THUMB_MAX_EDGE = 480
const FULL_QUALITY = 82
const THUMB_QUALITY = 72

export type MirroredImage = {
  url: string
  thumbnail_url: string
  filename: string
  mimeType: string
  bytes: number
  thumbnail_bytes: number
  content_hash: string
  asset_id: string
  width: number | null
  height: number | null
  deduplicated: boolean
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number)
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) {
    return false
  }
  const [a, b] = parts
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

function isPrivateIp(address: string): boolean {
  if (isIP(address) === 4) return isPrivateIpv4(address)
  const normalized = address.toLowerCase()
  return (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:")
  )
}

async function assertPublicImageHost(hostname: string): Promise<void> {
  const host = hostname.toLowerCase().replace(/\.$/, "")
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home") ||
    !host.includes(".")
  ) {
    throw new Error("Local or private image URLs cannot be imported.")
  }
  const addresses = await lookup(host, { all: true, verbatim: true })
  if (
    !addresses.length ||
    addresses.some((entry) => isPrivateIp(entry.address))
  ) {
    throw new Error("Image URL resolves to a private or local address.")
  }
}

async function downloadImage(rawUrl: string): Promise<{
  buffer: Buffer
  mimeType: string
}> {
  let current = normalizeImportUrl(rawUrl)

  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    const url = new URL(current)
    await assertPublicImageHost(url.hostname)
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      headers: {
        "user-agent": "TalaroCatalogBot/0.1 (+https://talaro.local)",
        accept: "image/jpeg,image/png,image/webp,*/*;q=0.1",
      },
    })

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location")
      if (!location || redirect === MAX_REDIRECTS) {
        throw new Error("Too many redirects while fetching the image.")
      }
      const next = new URL(location, url)
      if (next.protocol !== "http:" && next.protocol !== "https:") {
        throw new Error("The image redirected to an unsafe URL.")
      }
      current = next.toString()
      continue
    }

    if (!response.ok) {
      throw new Error(`Could not download image (HTTP ${response.status}).`)
    }
    const mimeType = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase()
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(mimeType)) {
      throw new Error("The selected image is not a supported JPEG, PNG, or WebP image.")
    }
    const length = Number(response.headers.get("content-length") || "0")
    if (length > MAX_IMAGE_BYTES) {
      throw new Error("The selected image is too large to import.")
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error("Could not read the selected image.")
    const chunks: Uint8Array[] = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel()
        throw new Error("The selected image is too large to import.")
      }
      chunks.push(value)
    }
    return {
      buffer: Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))),
      mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
    }
  }

  throw new Error("Could not download image.")
}

async function optimizeImage(buffer: Buffer) {
  const source = sharp(buffer, { failOn: "error" }).rotate()
  const metadata = await source.metadata()
  const image = await source
    .clone()
    .resize({
      width: FULL_MAX_EDGE,
      height: FULL_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: FULL_QUALITY, effort: 4 })
    .toBuffer()
  const thumbnail = await source
    .clone()
    .resize({
      width: THUMB_MAX_EDGE,
      height: THUMB_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: THUMB_QUALITY, effort: 4 })
    .toBuffer()
  return {
    image,
    thumbnail,
    width: metadata.width ?? null,
    height: metadata.height ?? null,
  }
}

function fileProvider(container: any) {
  const fileModule = container.resolve(Modules.FILE) as any
  const provider =
    typeof fileModule?.getProvider === "function"
      ? fileModule.getProvider()
      : fileModule
  if (!provider?.upload) throw new Error("Talaro file storage is not configured.")
  return provider
}

/**
 * Downloads an approved image once, creates compressed WebP full/card
 * versions, and reuses the existing asset when the same bytes are imported
 * again. The source URL is only provenance; published pages use Talaro URLs.
 */
export async function mirrorRemoteImage(
  container: any,
  rawUrl: string
): Promise<MirroredImage> {
  const { buffer } = await downloadImage(rawUrl)
  const contentHash = createHash("sha256").update(buffer).digest("hex")
  const service = container.resolve(CATALOG_IMPORT_MODULE) as any

  const [existing] = await service.listImageAssets({ content_hash: contentHash })
  if (existing) {
    return {
      url: existing.image_url,
      thumbnail_url: existing.thumbnail_url || existing.image_url,
      filename: existing.image_file_key || "talaro-image.webp",
      mimeType: existing.mime_type,
      bytes: Number(existing.bytes),
      thumbnail_bytes: Number(existing.thumbnail_bytes || 0),
      content_hash: contentHash,
      asset_id: existing.id,
      width: existing.width ?? null,
      height: existing.height ?? null,
      deduplicated: true,
    }
  }

  const optimized = await optimizeImage(buffer)
  const provider = fileProvider(container)
  const filename = `talaro-${contentHash.slice(0, 24)}.webp`
  const thumbnailFilename = `talaro-${contentHash.slice(0, 24)}-card.webp`

  const [image, thumbnail] = await Promise.all([
    provider.upload({
      filename,
      mimeType: "image/webp",
      content: optimized.image.toString("base64"),
      access: "public",
    }),
    provider.upload({
      filename: thumbnailFilename,
      mimeType: "image/webp",
      content: optimized.thumbnail.toString("base64"),
      access: "public",
    }),
  ])
  if (!image?.url || !thumbnail?.url) {
    throw new Error("Talaro could not store the product image.")
  }

  let asset: any
  let deduplicated = false
  try {
    ;[asset] = await service.createImageAssets([
      {
        content_hash: contentHash,
        source_url: rawUrl,
        image_url: image.url,
        thumbnail_url: thumbnail.url,
        image_file_key: image.key || image.Key || null,
        thumbnail_file_key: thumbnail.key || thumbnail.Key || null,
        mime_type: "image/webp",
        bytes: optimized.image.byteLength,
        thumbnail_bytes: optimized.thumbnail.byteLength,
        width: optimized.width,
        height: optimized.height,
      },
    ])
  } catch (error) {
    // Another import may have stored the same bytes concurrently. Reuse its
    // asset and remove our duplicate uploads instead of failing the seller.
    const [existing] = await service.listImageAssets({
      content_hash: contentHash,
    })
    if (!existing) throw error
    asset = existing
    deduplicated = true
    const provider = fileProvider(container)
    const duplicateKeys = [image.key || image.Key, thumbnail.key || thumbnail.Key]
      .filter(Boolean)
      .filter(
        (key) =>
          key !== existing.image_file_key &&
          key !== existing.thumbnail_file_key
      )
    if (duplicateKeys.length && provider?.delete) {
      await provider.delete(
        duplicateKeys.map((fileKey: string) => ({ fileKey }))
      )
    }
  }

  return {
    url: asset.image_url,
    thumbnail_url: asset.thumbnail_url || asset.image_url,
    filename: asset.image_file_key || filename,
    mimeType: asset.mime_type,
    bytes: Number(asset.bytes),
    thumbnail_bytes: Number(asset.thumbnail_bytes || 0),
    content_hash: contentHash,
    asset_id: asset.id,
    width: asset.width ?? null,
    height: asset.height ?? null,
    deduplicated,
  }
}

export const IMAGE_MIRROR_LIMITS = {
  maxBytes: MAX_IMAGE_BYTES,
  timeoutMs: IMAGE_TIMEOUT_MS,
  redirects: MAX_REDIRECTS,
  fullMaxEdge: FULL_MAX_EDGE,
  thumbnailMaxEdge: THUMB_MAX_EDGE,
  fullQuality: FULL_QUALITY,
  thumbnailQuality: THUMB_QUALITY,
}
