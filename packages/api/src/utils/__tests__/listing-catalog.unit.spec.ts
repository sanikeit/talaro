import {
  categoryTemplate,
  formatListingPrice,
  normalizePriceMode,
} from "../listing-catalog"

describe("general listing catalog", () => {
  test("uses general category for unknown category ids", () => {
    expect(categoryTemplate("unknown").id).toBe("general")
    expect(categoryTemplate(null).id).toBe("general")
  })

  test("hardware template has only relevant fields", () => {
    const template = categoryTemplate("tools-hardware")
    expect(template.attributes).toEqual(
      expect.arrayContaining(["brand", "power", "material", "warranty"])
    )
    expect(template.attributes).not.toContain("compatibility")
  })

  test("clothing template focuses on size/color/material", () => {
    const template = categoryTemplate("clothing-footwear")
    expect(template.attributes).toEqual(
      expect.arrayContaining(["size", "color", "material"])
    )
    expect(template.attributes).not.toContain("power")
  })

  test("normalizes price modes with safe fallback", () => {
    expect(normalizePriceMode("fixed")).toBe("fixed")
    expect(normalizePriceMode("negotiable")).toBe("negotiable")
    expect(normalizePriceMode("starting_from")).toBe("starting_from")
    expect(normalizePriceMode("on_request")).toBe("on_request")
    expect(normalizePriceMode("weird")).toBe("on_request")
  })

  test("formats fixed, negotiable, starting-from and on-request prices", () => {
    expect(formatListingPrice(2499, "fixed")).toBe("₹2,499")
    expect(formatListingPrice(2499, "negotiable")).toBe("₹2,499 · Negotiable")
    expect(formatListingPrice(2499, "starting_from")).toBe("From ₹2,499")
    expect(formatListingPrice(null, "on_request")).toBe("Price on request")
    expect(formatListingPrice(2499, "on_request")).toBe("Price on request")
  })
})