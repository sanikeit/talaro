import { publicListingMetadata } from "../../utils/listing-catalog"
import { validateListingInput } from "../../utils/listing-input"

describe("quick listing validation", () => {
  test("requires only a title and defaults to general category", () => {
    const input = validateListingInput({ title: "  Hammer  " })
    expect(input.title).toBe("Hammer")
    expect(input.category_id).toBe("general")
    expect(input.price_mode).toBe("on_request")
    expect(input.price_amount).toBeNull()
  })

  test("keeps only category-relevant optional attributes", () => {
    const input = validateListingInput({
      title: "Cotton shirt",
      category_id: "clothing-footwear",
      attributes: {
        size: "L",
        color: "Blue",
        power: "600W",
        compatibility: "ignored",
      },
    })
    expect(input.attributes).toEqual({ size: "L", color: "Blue" })
  })

  test("rejects invalid image URLs", () => {
    expect(() =>
      validateListingInput({ title: "Drill", image_url: "javascript:alert(1)" })
    ).toThrow("Image URL")
  })

  test("requires a price unless price mode is on request", () => {
    expect(() =>
      validateListingInput({ title: "Drill", price_mode: "negotiable" })
    ).toThrow("Enter a price")
    expect(
      validateListingInput({
        title: "Drill",
        price_mode: "negotiable",
        price_amount: "2499",
      }).price_amount
    ).toBe(2499)
    expect(
      validateListingInput({
        title: "Drill",
        price_mode: "on_request",
        price_amount: "2499",
      }).price_amount
    ).toBeNull()
  })

  test("reads back category and price metadata", () => {
    const metadata = publicListingMetadata({
      talaro_category: "appliances-electronics",
      talaro_attributes: { brand: "Samsung", warranty: "1 year" },
      price_mode: "starting_from",
      price_amount: 32999,
    })
    expect(metadata.category.id).toBe("appliances-electronics")
    expect(metadata.attributes).toEqual({
      brand: "Samsung",
      warranty: "1 year",
    })
    expect(metadata.price_mode).toBe("starting_from")
    expect(metadata.price_amount).toBe(32999)
  })
})