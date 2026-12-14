import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createOffersWorkflow,
  createProductsWorkflow,
  updateOffersWorkflow,
} from "@mercurjs/core/workflows"
import {
  deleteProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { AVAILABILITY_MODULE } from "../../../modules/availability"
import { seedSellerShippingProfile } from "../../../workflows/seller/seed-shipping-profile"
import {
  categoryTemplate,
  publicListingMetadata,
} from "../../../utils/listing-catalog"
import {
  listingMetadata,
  type QuickListingInput,
} from "../../../utils/listing-input"

export async function resolveListingCategoryId(
  container: any,
  templateId: string
): Promise<string | null> {
  const template = categoryTemplate(templateId)
  if (template.id === "general") return null
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_category",
    fields: ["id", "name"],
    filters: { name: template.label },
  })
  if (data?.[0]?.id) return data[0].id

  const { createProductCategoriesWorkflow } = await import(
    "@medusajs/medusa/core-flows"
  )
  const { result } = await createProductCategoriesWorkflow(container).run({
    input: {
      product_categories: [
        {
          name: template.label,
          is_active: true,
          is_internal: false,
        },
      ],
    },
  })
  return result?.[0]?.id ?? null
}

export async function createQuickListing(
  container: any,
  sellerId: string,
  memberId: string,
  input: QuickListingInput
) {
  const categoryId = await resolveListingCategoryId(container, input.category_id)
  const metadata = listingMetadata(input)
  const sku = `TL-${sellerId.slice(-5)}-${Date.now().toString(36)}`.toUpperCase()
  const shippingProfile = await seedSellerShippingProfile(container, {
    id: sellerId,
  })

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: input.title,
          description: input.description ?? undefined,
          status: "published",
          thumbnail: input.image_url ?? undefined,
          images: input.image_url ? [{ url: input.image_url }] : undefined,
          category_ids: categoryId ? [categoryId] : undefined,
          metadata,
          seller_ids: [sellerId],
          variants: [
            {
              title: "Default",
              sku,
              manage_inventory: false,
            },
          ],
        },
      ],
    },
  })
  const product = products[0]
  if (!product?.id) {
    throw new Error("Could not create the product.")
  }

  // Mercur's create-products workflow returns products without the variants
  // it creates from `products[].variants`, so read the variant back.
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: productsWithVariants } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id"],
    filters: { id: product.id },
  })
  const variant = productsWithVariants?.[0]?.variants?.[0]
  if (!variant?.id) {
    throw new Error("Could not create the default product variant.")
  }

  const prices =
    input.price_mode === "on_request" || input.price_amount === null
      ? []
      : [{ amount: input.price_amount, currency_code: "inr" }]

  const { result: offers } = await createOffersWorkflow(container).run({
    input: {
      offers: [
        {
          seller_id: sellerId,
          created_by: memberId,
          sku,
          variant_id: variant.id,
          shipping_profile_id: shippingProfile.id,
          inventory_items: [{ sku, required_quantity: 1 }],
          prices,
          manage_inventory: false,
          metadata,
        },
      ],
    },
  })
  const offer = offers[0]

  const availability = container.resolve(AVAILABILITY_MODULE) as any
  await availability.createOfferAvailabilities([
    {
      offer_id: offer.id,
      seller_id: sellerId,
      last_confirmed_at: new Date(),
      status: "green",
      report_count: 0,
    },
  ])

  return { product, offer, category_id: categoryId }
}

export async function updateQuickListing(
  container: any,
  sellerId: string,
  input: QuickListingInput & { product_id: string; offer_id?: string }
) {
  if (!input.offer_id) {
    throw new Error("Offer id is required.")
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: owned } = await query.graph({
    entity: "offer",
    fields: ["id", "seller_id", "product_id", "metadata"],
    filters: {
      id: input.offer_id,
      seller_id: sellerId,
    },
  })
  const offer = owned?.[0]
  if (!offer || offer.product_id !== input.product_id) {
    throw new Error("Listing not found.")
  }

  const existingMetadata =
    offer.metadata && typeof offer.metadata === "object"
      ? (offer.metadata as Record<string, unknown>)
      : {}
  const metadata = {
    ...listingMetadata(input),
    talaro_thumbnail:
      input.thumbnail_url ?? existingMetadata.talaro_thumbnail ?? null,
  }
  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: input.product_id },
      update: {
        title: input.title,
        description: input.description,
        thumbnail: input.image_url,
        metadata,
      },
    },
  })

  const prices =
    input.price_mode === "on_request" || input.price_amount === null
      ? []
      : [{ amount: input.price_amount, currency_code: "inr" }]

  const { result: offers } = await updateOffersWorkflow(container).run({
    input: {
      offers: [{ id: offer.id, metadata, prices }],
    },
  })

  return { product_id: input.product_id, offer: offers?.[0] ?? offer }
}

export async function deleteQuickListing(container: any, productId: string) {
  await deleteProductsWorkflow(container).run({
    input: { ids: [productId] },
  })
}

export { publicListingMetadata }
