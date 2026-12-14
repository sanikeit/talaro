import {
  mergeOfferPublicMetadata,
  mergePublicListingMetadata,
  validateAdminListingInput,
} from "../../api/admin/listings/moderation-validation"

describe("admin listing moderation", () => {
  test("uses only public fields from the admin form", () => {
    const input = validateAdminListingInput({
      title: " Bosch GSB 600 ",
      category_id: "tools-hardware",
      description: " Corrected description ",
      image_url: "https://example.com/drill.jpg",
      attributes: { brand: "Bosch", power: "600W", compatibility: "ignore" },
      price_mode: "fixed",
      price_amount: 1,
      seller_id: "attacker",
      status: "published",
    })
    expect(input).toEqual({
      title: "Bosch GSB 600",
      category_id: "tools-hardware",
      description: "Corrected description",
      image_url: "https://example.com/drill.jpg",
      attributes: { brand: "Bosch", power: "600W" },
    })
    expect(input).not.toHaveProperty("seller_id")
    expect(input).not.toHaveProperty("status")
  })

  test("merges public metadata without touching seller price mode or amount", () => {
    const existing = {
      talaro_listing: true,
      talaro_category: "appliances-electronics",
      talaro_attributes: { brand: "Old" },
      price_mode: "negotiable",
      price_amount: 4999,
      seller_internal: "keep",
    }
    expect(
      mergePublicListingMetadata(existing, {
        category_id: "tools-hardware",
        attributes: { brand: "Bosch", power: "600W" },
      })
    ).toEqual({
      talaro_listing: true,
      talaro_category: "tools-hardware",
      talaro_attributes: { brand: "Bosch", power: "600W" },
      price_mode: "negotiable",
      price_amount: 4999,
      seller_internal: "keep",
    })
    expect(
      mergeOfferPublicMetadata(existing, {
        category_id: "tools-hardware",
        attributes: { brand: "Bosch" },
      })
    ).toEqual(expect.objectContaining({
      talaro_category: "tools-hardware",
      price_mode: "negotiable",
      price_amount: 4999,
      seller_internal: "keep",
    }))
  })
})