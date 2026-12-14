import {
  formatExtractedListing,
  formatScrapedListing,
  normalizeImportUrl,
  scrapeProductHtml,
} from "../listing-scraper"
import { formatWithSmallModel, type FormatterResult } from "../listing-formatter"

const PRODUCT_HTML = `<!doctype html>
<html><head>
  <title>Fallback title</title>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Bosch GSB 600 Drill",
    "description": "Heavy duty drill for concrete and wood.",
    "image": "https://cdn.example.com/drill.jpg",
    "brand": { "@type": "Brand", "name": "Bosch" },
    "mpn": "GSB-600",
    "gtin13": "8901234567890",
    "additionalProperty": [
      { "@type": "PropertyValue", "name": "Power", "value": "600W" },
      { "@type": "PropertyValue", "name": "Warranty", "value": "1 year" },
      { "@type": "PropertyValue", "name": "Colour", "value": "Blue" }
    ],
    "offers": {
      "@type": "Offer",
      "price": "2499.00",
      "priceCurrency": "INR"
    }
  }
  </script>
</head><body>
  <table>
    <tr><th>Material</th><td>Metal</td></tr>
    <tr><th>Power</th><td>600W</td></tr>
  </table>
</body></html>`

const CLOTHING_HTML = `<!doctype html>
<html><head>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Cotton Shirt",
    "brand": "Local Loom",
    "color": "Blue",
    "size": "L",
    "offers": { "@type": "Offer", "price": "799", "priceCurrency": "INR" }
  }
  </script>
</head><body></body></html>`

describe("catalog scraping and formatting", () => {
  test("extracts Product JSON-LD into category-aware fields", () => {
    const page = scrapeProductHtml(PRODUCT_HTML, "https://shop.example.com/drill")
    const listing = formatScrapedListing(
      page,
      "https://shop.example.com/drill"
    )

    expect(listing.title).toBe("Bosch GSB 600 Drill")
    expect(listing.category_id).toBe("tools-hardware")
    expect(listing.attributes).toEqual(
      expect.objectContaining({
        brand: "Bosch",
        model: "GSB-600",
        power: "600W",
        warranty: "1 year",
        material: "Metal",
      })
    )
    expect(listing.attributes).not.toHaveProperty("color")
    expect(listing.price_mode).toBe("fixed")
    expect(listing.price_amount).toBe(2499)
    expect(listing.image_url).toBe("https://cdn.example.com/drill.jpg")
  })

  test("drops attributes that are irrelevant to the chosen category", () => {
    const page = scrapeProductHtml(
      CLOTHING_HTML,
      "https://shop.example.com/shirt"
    )
    const listing = formatScrapedListing(
      page,
      "https://shop.example.com/shirt"
    )
    expect(listing.category_id).toBe("clothing-footwear")
    expect(listing.attributes).toEqual(
      expect.objectContaining({ brand: "Local Loom", color: "Blue", size: "L" })
    )
  })

  test("small model cannot force an unsupported price mode or attribute", () => {
    const fallback = formatScrapedListing(
      scrapeProductHtml(PRODUCT_HTML, "https://shop.example.com/drill"),
      "https://shop.example.com/drill"
    )
    const listing = formatExtractedListing(
      {
        title: "Bosch GSB 600 Drill",
        category_id: "tools-hardware",
        attributes: {
          brand: "Bosch",
          power: "600W",
          color: "Blue",
          compatibility: "Not allowed here",
        },
        price_mode: "negotiable",
        price_amount: 2499,
      },
      "https://shop.example.com/drill",
      fallback
    )
    expect(listing.price_mode).toBe("fixed")
    expect(listing.attributes).toEqual({ brand: "Bosch", power: "600W" })
  })

  test("unknown category falls back to general and unknown attrs are dropped", () => {
    const listing = formatExtractedListing(
      {
        title: "Mystery item",
        category_id: "made-up-category",
        attributes: { power: "600W", condition: "Used" },
      },
      "https://shop.example.com/item"
    )
    expect(listing.category_id).toBe("general")
    expect(listing.attributes).toEqual({ condition: "Used" })
  })

  test("blocks local and malformed URLs", () => {
    expect(() => normalizeImportUrl("http://localhost:9000/product")).toThrow(
      "Local or private"
    )
    expect(() => normalizeImportUrl("http://127.0.0.1/product")).toThrow(
      "Local or private"
    )
    expect(() => normalizeImportUrl("file:///etc/passwd")).toThrow(
      "valid http"
    )
    expect(normalizeImportUrl("https://example.com/p/1#details")).toBe(
      "https://example.com/p/1"
    )
  })

  test("formatter falls back when no model is configured", async () => {
    const page = scrapeProductHtml(
      PRODUCT_HTML,
      "https://shop.example.com/drill"
    )
    const fallback = formatScrapedListing(
      page,
      "https://shop.example.com/drill"
    )
    const result: FormatterResult = await formatWithSmallModel(
      page,
      "https://shop.example.com/drill",
      fallback
    )
    expect(result.extractor).toBe("deterministic")
    expect(result.listing.title).toBe("Bosch GSB 600 Drill")
    expect(result.listing.price_mode).toBe("fixed")
    expect(result.listing.price_amount).toBe(2499)
  })
})