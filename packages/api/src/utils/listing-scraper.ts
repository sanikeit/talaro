import { createHash } from "node:crypto"
import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import {
  categoryTemplate,
  type ListingAttributeKey,
  type PriceMode,
} from "./listing-catalog"

const MAX_HTML_BYTES = 2_000_000
const MAX_TEXT_CHARS = 30_000
const FETCH_TIMEOUT_MS = 12_000
const MAX_REDIRECTS = 3

export type ScrapedListing = {
  source_url: string
  source_host: string
  source_hash: string
  title: string
  description: string | null
  image_url: string | null
  category_id: string
  attributes: Record<string, string>
  price_mode: PriceMode
  price_amount: number | null
  source_price_text: string | null
  source_currency: string | null
  raw_text: string
  warnings: string[]
}

export type ScrapedProductPage = {
  title: string
  description: string | null
  image_url: string | null
  brand: string | null
  price_text: string | null
  currency: string | null
  gtin: string | null
  mpn: string | null
  attributes: Record<string, unknown>
  raw_text: string
  warnings: string[]
}

function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  }
  return value.replace(
    /&(#x?[0-9a-f]+|[a-z]+);/gi,
    (entity, code: string) => {
      if (code[0] === "#") {
        const hex = code[1]?.toLowerCase() === "x"
        const raw = hex ? code.slice(2) : code.slice(1)
        const point = Number.parseInt(raw, hex ? 16 : 10)
        return Number.isFinite(point) ? String.fromCodePoint(point) : entity
      }
      return named[code.toLowerCase()] ?? entity
    }
  )
}

function cleanText(value: unknown, max = 500): string {
  if (typeof value !== "string") return ""
  return decodeEntities(
    value
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
}

function normalizeHttpUrl(value: unknown, base?: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null
  try {
    const url = base ? new URL(value, base) : new URL(value)
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    if (url.username || url.password) return null
    url.hash = ""
    return url.toString()
  } catch {
    return null
  }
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

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "")
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home") ||
    !host.includes(".") ||
    (isIP(host) !== 0 && isPrivateIp(host))
  )
}

function isAmazonHostname(hostname: string): boolean {
  return /(^|\.)amazon\.[a-z.]+$/i.test(hostname)
}

export function normalizeImportUrl(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("Product URL is required.")
  }
  const url = normalizeHttpUrl(raw.trim())
  if (!url) throw new Error("Enter a valid http:// or https:// product URL.")
  const parsed = new URL(url)
  if (isLocalHostname(parsed.hostname)) {
    throw new Error("Local or private URLs cannot be imported.")
  }
  return url
}

async function assertPublicHost(hostname: string): Promise<void> {
  if (isLocalHostname(hostname)) {
    throw new Error("Local or private URLs cannot be imported.")
  }
  const addresses = await lookup(hostname, { all: true, verbatim: true })
  if (
    !addresses.length ||
    addresses.some((entry) => isPrivateIp(entry.address))
  ) {
    throw new Error("URL resolves to a private or local address.")
  }
}

export async function crawlProductPage(rawUrl: unknown): Promise<{
  url: string
  html: string
  contentType: string
}> {
  let current = normalizeImportUrl(rawUrl)

  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    const url = new URL(current)
    await assertPublicHost(url.hostname)

    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "user-agent":
          "TalaroCatalogBot/0.1 (+https://talaro.local; seller-requested import)",
        accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
      },
    })

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location")
      if (!location || redirect === MAX_REDIRECTS) {
        throw new Error("Too many redirects while fetching the product page.")
      }
      const next = normalizeHttpUrl(location, url.toString())
      if (!next) throw new Error("The page redirected to an unsafe URL.")
      current = next
      continue
    }

    if (!response.ok) {
      if (
        isAmazonHostname(url.hostname) &&
        [403, 429, 503].includes(response.status)
      ) {
        throw new Error(
          "Amazon blocks automatic product imports. Add the product details manually."
        )
      }
      throw new Error(`Could not fetch product page (HTTP ${response.status}).`)
    }

    const contentType = response.headers.get("content-type") || ""
    if (!/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)) {
      throw new Error("The URL did not return an HTML product page.")
    }

    const length = Number(response.headers.get("content-length") || "0")
    if (length > MAX_HTML_BYTES) {
      throw new Error("The product page is too large to import.")
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error("Could not read the product page.")
    const chunks: Uint8Array[] = []
    let total = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_HTML_BYTES) {
        await reader.cancel()
        throw new Error("The product page is too large to import.")
      }
      chunks.push(value)
    }
    return {
      url: current,
      html: Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString(
        "utf8"
      ),
      contentType,
    }
  }

  throw new Error("Could not fetch product page.")
}

function parseAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  const pattern =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(tag))) {
    attributes[match[1].toLowerCase()] =
      match[2] ?? match[3] ?? match[4] ?? ""
  }
  return attributes
}

function firstMeta(html: string, keys: string[]): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = parseAttributes(tag)
    const key = (
      attrs.property ||
      attrs.name ||
      attrs.itemprop ||
      ""
    ).toLowerCase()
    if (keys.includes(key) && attrs.content) {
      return cleanText(attrs.content, 2000)
    }
  }
  return ""
}

function firstImage(html: string, baseUrl: string): string | null {
  const meta = firstMeta(html, ["og:image", "twitter:image", "image"])
  if (meta) return normalizeHttpUrl(meta, baseUrl)

  for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
    const src = parseAttributes(tag).src
    const normalized = normalizeHttpUrl(src, baseUrl)
    if (normalized) return normalized
  }
  return null
}

function flattenJsonLd(value: any): any[] {
  if (!value) return []
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd)
  if (typeof value !== "object") return []
  return [value, ...flattenJsonLd(value["@graph"])]
}

function typeMatches(value: any, type: string): boolean {
  const raw = value?.["@type"]
  const types = Array.isArray(raw) ? raw : [raw]
  return types.some((entry) =>
    String(entry || "")
      .toLowerCase()
      .includes(type)
  )
}

function readJsonLd(html: string): any[] {
  const results: any[] = []
  const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || []
  for (const script of scripts) {
    const openTag = script.slice(0, script.indexOf(">") + 1)
    const attrs = parseAttributes(openTag)
    if ((attrs.type || "").toLowerCase() !== "application/ld+json") continue

    const raw = script
      .slice(script.indexOf(">") + 1)
      .replace(/<\/script>\s*$/i, "")
      .trim()
    if (!raw) continue

    for (const candidate of [raw, cleanText(raw, MAX_TEXT_CHARS)]) {
      try {
        results.push(...flattenJsonLd(JSON.parse(candidate)))
        break
      } catch {
        // Try the next representation.
      }
    }
  }
  return results
}

function readSpecificationTable(html: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  const rows = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []
  for (const row of rows) {
    const cells = row.match(/<t[hd]\b[^>]*>[\s\S]*?<\/t[hd]>/gi) || []
    if (cells.length < 2) continue
    const rawKey = cells[0] || ""
    const rawValue = cells[1] || ""
    const key = cleanText(
      rawKey.replace(/^<[^>]+>/, "").replace(/<[^>]+>$/, ""),
      80
    ).toLowerCase()
    const value = cleanText(rawValue, 200)
    if (key && value) attributes[key] = value
  }
  return attributes
}

function normalizeAttributeKey(key: string): string {
  const normalized = key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
  const aliases: Record<string, string> = {
    brand: "brand",
    manufacturer: "brand",
    model: "model",
    "model number": "model",
    mpn: "model",
    material: "material",
    power: "power",
    wattage: "power",
    size: "size",
    colour: "color",
    color: "color",
    dimensions: "dimensions",
    weight: "weight",
    capacity: "capacity",
    warranty: "warranty",
    compatibility: "compatibility",
    voltage: "voltage",
    unit: "unit",
    "pack size": "quantity",
    quantity: "quantity",
    condition: "condition",
  }
  return aliases[normalized] || ""
}

function pickAttributes(
  raw: Record<string, unknown>,
  categoryId: string
): Record<string, string> {
  const allowed = new Set(categoryTemplate(categoryId).attributes)
  const attributes: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw || {})) {
    const normalized = normalizeAttributeKey(key)
    if (!normalized || !allowed.has(normalized as ListingAttributeKey)) continue
    const cleaned = cleanText(value, 200)
    if (cleaned) attributes[normalized] = cleaned
  }
  return attributes
}

function guessCategory(
  title: string,
  attributes: Record<string, unknown>,
  rawText: string
): string {
  const haystack = `${title} ${Object.values(attributes).join(" ")} ${rawText}`
    .toLowerCase()
    .slice(0, 10_000)
  const scores: Array<[string, RegExp]> = [
    [
      "clothing-footwear",
      /\b(shirt|jeans|saree|sari|kurta|shoe|sneaker|footwear|dress|t-shirt)\b/g,
    ],
    [
      "appliances-electronics",
      /\b(tv|television|refrigerator|fridge|washing machine|laptop|mobile|phone|electronics|appliance)\b/g,
    ],
    [
      "electrical-plumbing",
      /\b(wire|switch|socket|pipe|tap|faucet|pump|plumbing|electric)\b/g,
    ],
    [
      "construction",
      /\b(cement|steel|brick|sand|tile|paint|construction|plywood)\b/g,
    ],
    [
      "auto-parts",
      /\b(brake|clutch|tyre|tire|battery|spark plug|auto part|two-wheeler)\b/g,
    ],
    [
      "grocery-essentials",
      /\b(rice|flour|atta|grocery|oil|sugar|tea|dal|spice)\b/g,
    ],
    [
      "tools-hardware",
      /\b(drill|hammer|pliers|screwdriver|wrench|saw|hardware|tool|bolt|nut)\b/g,
    ],
  ]
  let best = "general"
  let bestScore = 0
  for (const [category, pattern] of scores) {
    const matches = haystack.match(pattern)
    if (matches && matches.length > bestScore) {
      best = category
      bestScore = matches.length
    }
  }
  return bestScore > 0 ? best : "general"
}

function parsePrice(
  raw: unknown
): { text: string | null; amount: number | null } {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return { text: String(raw), amount: raw }
  }
  const text = cleanText(raw, 200)
  if (!text) return { text: null, amount: null }
  const match = text
    .replace(/,/g, "")
    .match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)/i)
  const amount = match ? Number(match[1]) : null
  return {
    text,
    amount:
      amount !== null && Number.isFinite(amount) && amount >= 0
        ? amount
        : null,
  }
}

function definedAttributes(
  raw: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(raw).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  )
}

function extractFromProduct(product: any, baseUrl: string) {
  const offer = Array.isArray(product.offers)
    ? product.offers[0]
    : product.offers
  const priceText = cleanText(
    product.price ??
      offer?.price ??
      offer?.priceSpecification?.price ??
      product.offers?.price,
    200
  )
  const currency = cleanText(
    offer?.priceCurrency ??
      product.priceCurrency ??
      product.offers?.priceCurrency,
    10
  )
  const attributes: Record<string, unknown> = definedAttributes({
    brand: product.brand?.name ?? product.brand,
    model: product.model ?? product.mpn,
    mpn: product.mpn,
    material: product.material,
    size: product.size,
    color: product.color,
    weight: product.weight?.value ?? product.weight,
    gtin: product.gtin ?? product.gtin13 ?? product.gtin12,
    sku: product.sku,
  })
  if (Array.isArray(product.additionalProperty)) {
    for (const property of product.additionalProperty) {
      const key = cleanText(property?.name, 80)
      if (key) attributes[key] = property?.value
    }
  }
  return {
    title: cleanText(product.name, 200),
    description: cleanText(product.description, 5000),
    image_url: normalizeHttpUrl(
      Array.isArray(product.image)
        ? product.image[0]
        : product.image?.url ?? product.image,
      baseUrl
    ),
    brand: cleanText(product.brand?.name ?? product.brand, 200) || null,
    price_text: priceText || null,
    currency: currency || null,
    gtin:
      cleanText(product.gtin ?? product.gtin13 ?? product.gtin12, 80) || null,
    mpn: cleanText(product.mpn, 120) || null,
    attributes,
  }
}

export function scrapeProductHtml(
  html: string,
  baseUrl: string
): ScrapedProductPage {
  const warnings: string[] = []
  const jsonLd = readJsonLd(html)
  const product = jsonLd.find((entry) => typeMatches(entry, "product"))

  const extracted = product
    ? extractFromProduct(product, baseUrl)
    : {
        title: "",
        description: "",
        image_url: null,
        brand: null,
        price_text: null,
        currency: null,
        gtin: null,
        mpn: null,
        attributes: {},
      }

  const title =
    extracted.title ||
    firstMeta(html, ["og:title", "twitter:title"]) ||
    cleanText(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1], 200)
  const description =
    extracted.description ||
    firstMeta(html, [
      "og:description",
      "description",
      "twitter:description",
    ])
  const imageUrl = extracted.image_url || firstImage(html, baseUrl)
  const tableAttributes = readSpecificationTable(html)
  const mergedAttributes: Record<string, unknown> = {
    ...tableAttributes,
    ...extracted.attributes,
  }

  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] || html
  const rawText = cleanText(body, MAX_TEXT_CHARS)

  if (!product) warnings.push("No Product JSON-LD found; used page metadata.")
  if (!extracted.price_text) {
    const priceMeta = firstMeta(html, [
      "product:price:amount",
      "og:price:amount",
      "price",
    ])
    if (priceMeta) extracted.price_text = priceMeta
  }

  const categoryId = guessCategory(title, mergedAttributes, rawText)
  return {
    title: title || "",
    description: description || null,
    image_url: imageUrl,
    brand: extracted.brand,
    price_text: extracted.price_text,
    currency: extracted.currency,
    gtin: extracted.gtin,
    mpn: extracted.mpn,
    attributes: pickAttributes(mergedAttributes, categoryId),
    raw_text: rawText,
    warnings,
  }
}

export function formatScrapedListing(
  page: ScrapedProductPage,
  sourceUrl: string
): ScrapedListing {
  const url = normalizeImportUrl(sourceUrl)
  const parsedUrl = new URL(url)
  const title = cleanText(page.title, 200)
  if (!title) {
    throw new Error("Could not identify a product name on this page.")
  }
  const categoryId = guessCategory(title, page.attributes, page.raw_text)
  const { text: priceText, amount } = parsePrice(page.price_text)
  const attributes = pickAttributes(page.attributes, categoryId)

  if (page.gtin && !attributes.model) {
    attributes.model = page.mpn || page.gtin
  }

  const warnings = [...page.warnings]
  if (!attributes.brand && page.brand) {
    attributes.brand = page.brand
  }
  if (!Object.keys(attributes).length) {
    warnings.push("No category-specific attributes were found.")
  }

  return {
    source_url: url,
    source_host: parsedUrl.hostname,
    source_hash: createHash("sha256").update(url).digest("hex"),
    title,
    description: cleanText(page.description, 5000) || null,
    image_url: normalizeHttpUrl(page.image_url, url),
    category_id: categoryId,
    attributes,
    price_mode: amount === null ? "on_request" : "fixed",
    price_amount: amount,
    source_price_text: priceText,
    source_currency: cleanText(page.currency, 10) || null,
    raw_text: page.raw_text.slice(0, MAX_TEXT_CHARS),
    warnings,
  }
}

export function formatExtractedListing(
  raw: any,
  sourceUrl: string,
  fallback?: Partial<ScrapedListing>
): ScrapedListing {
  const url = normalizeImportUrl(sourceUrl)
  const parsedUrl = new URL(url)
  const title = cleanText(raw?.title, 200)
  if (!title) throw new Error("Formatter did not return a valid product title.")

  const rawCategory =
    typeof raw?.category_id === "string" ? raw.category_id : ""
  const categoryId = categoryTemplate(rawCategory).id
  const attributes = pickAttributes(
    raw?.attributes && typeof raw.attributes === "object"
      ? raw.attributes
      : {},
    categoryId
  )
  const parsedPrice = parsePrice(raw?.price_amount ?? raw?.source_price_text)
  const requestedMode =
    raw?.price_mode === "fixed" || raw?.price_mode === "on_request"
      ? raw.price_mode
      : null
  const priceMode =
    requestedMode === "on_request" || parsedPrice.amount === null
      ? "on_request"
      : "fixed"
  const priceAmount = priceMode === "on_request" ? null : parsedPrice.amount

  if (priceMode !== "on_request" && priceAmount === null) {
    throw new Error("Formatter returned a price mode without a valid price.")
  }

  return {
    source_url: url,
    source_host: parsedUrl.hostname,
    source_hash:
      fallback?.source_hash || createHash("sha256").update(url).digest("hex"),
    title,
    description:
      cleanText(raw?.description, 5000) || fallback?.description || null,
    image_url:
      normalizeHttpUrl(raw?.image_url, url) || fallback?.image_url || null,
    category_id: categoryId,
    attributes,
    price_mode: priceMode,
    price_amount: priceAmount,
    source_price_text:
      cleanText(raw?.source_price_text, 200) ||
      fallback?.source_price_text ||
      null,
    source_currency:
      cleanText(raw?.source_currency, 10) ||
      fallback?.source_currency ||
      null,
    raw_text: fallback?.raw_text || "",
    warnings: Array.isArray(raw?.warnings)
      ? raw.warnings
          .map((warning: unknown) => cleanText(warning, 300))
          .filter(Boolean)
      : [],
  }
}
