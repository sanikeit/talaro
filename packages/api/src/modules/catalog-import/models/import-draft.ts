import { model } from "@medusajs/framework/utils"

export const ImportDraft = model
  .define("catalog_import_draft", {
    id: model.id({ prefix: "imp" }).primaryKey(),
    seller_id: model.text().searchable(),
    source_url: model.text(),
    source_host: model.text().searchable(),
    source_hash: model.text().nullable(),
    status: model.text().default("draft"), // draft | imported | discarded
    title: model.text(),
    category_id: model.text(),
    description: model.text().nullable(),
    image_url: model.text().nullable(),
    thumbnail_url: model.text().nullable(),
    source_image_url: model.text().nullable(),
    source_record_id: model.text().nullable(),
    image_asset_id: model.text().nullable(),
    attributes: model.json(),
    price_mode: model.text().default("on_request"),
    price_amount: model.number().nullable(),
    source_price_text: model.text().nullable(),
    source_currency: model.text().nullable(),
    warnings: model.json(),
    created_product_id: model.text().nullable(),
    created_offer_id: model.text().nullable(),
  })
  .indexes([
    {
      name: "idx_catalog_import_draft_seller",
      on: ["seller_id"],
      where: "deleted_at IS NULL",
    },
    {
      name: "idx_catalog_import_draft_status",
      on: ["status"],
      where: "deleted_at IS NULL",
    },
  ])

export default ImportDraft