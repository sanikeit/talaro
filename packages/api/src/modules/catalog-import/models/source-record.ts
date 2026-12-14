import { model } from "@medusajs/framework/utils"

export const SourceRecord = model
  .define("catalog_source_record", {
    id: model.id({ prefix: "src" }).primaryKey(),
    seller_id: model.text().searchable(),
    source_url: model.text(),
    source_host: model.text().searchable(),
    source_hash: model.text().searchable(),
    content_type: model.text().nullable(),
    extractor: model.text(),
    raw_text: model.text().nullable(),
    parsed: model.json(),
    warnings: model.json(),
  })
  .indexes([
    {
      name: "idx_catalog_source_record_seller_hash",
      on: ["seller_id", "source_hash"],
      where: "deleted_at IS NULL",
    },
  ])

export default SourceRecord