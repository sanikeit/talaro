import { model } from "@medusajs/framework/utils"

export const ListingModerationAction = model
  .define("listing_moderation_action", {
    id: model.id({ prefix: "lma" }).primaryKey(),
    product_id: model.text().searchable(),
    seller_id: model.text().nullable(),
    admin_id: model.text().searchable(),
    action: model.text(), // update | publish | unpublish
    reason: model.text().nullable(),
    before_data: model.json().nullable(),
    after_data: model.json().nullable(),
  })
  .indexes([
    {
      name: "idx_listing_moderation_product",
      on: ["product_id"],
      where: "deleted_at IS NULL",
    },
  ])

export default ListingModerationAction