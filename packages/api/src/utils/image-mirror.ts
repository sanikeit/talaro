import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import { Modules } from "@medusajs/framework/utils"
import { normalizeImportUrl } from "./listing-scraper"

const MAX_IMAGE_BYTES = 5_000_000
const IMAGE_TIMEOUT_MS = 12_000
const MAX_REDIRECTS = 3

export type MirroredImage = {
  url: string
  filename: string
  mimeType: string
  bytes: number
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

function safeFilename(rawUrl: string, mimeType: string): string {
  const extension = mimeType === "image/png" ? "png" : "jpg"
  const base = (() => {
    try {
      const name = new URL(rawUrl).pathname.split("/").pop() || "product"
      return name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-")
    } catch {
      return "product"
    }
  })()
  return `${base.slice(0, 80) || "product"}.${extension}`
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

/**
 * Downloads an approved listing image into Talaro file storage. This keeps
 * published listings independent of the source site and avoids hotlinking.
 */
export async function mirrorRemoteImage(
  container: any,
  rawUrl: string
): Promise<MirroredImage> {
  const { buffer, mimeType } = await downloadImage(rawUrl)
  const fileModule = container.resolve(Modules.FILE) as any
  const provider =
    typeof fileModule?.getProvider === "function"
      ? fileModule.getProvider()
      : fileModule
  if (!provider?.upload) {
    throw new Error("Talaro file storage is not configured.")
  }

  const filename = safeFilename(rawUrl, mimeType)
  const file = await provider.upload({
    filename,
    mimeType,
    content: buffer.toString("base64"),
    access: "public",
  })
  if (!file?.url) throw new Error("Talaro could not store the product image.")
  return {
    url: file.url,
    filename,
    mimeType,
    bytes: buffer.byteLength,
  }
}

export const IMAGE_MIRROR_LIMITS = {
  maxBytes: MAX_IMAGE_BYTES,
  timeoutMs: IMAGE_TIMEOUT_MS,
  redirects: MAX_REDIRECTS,
}