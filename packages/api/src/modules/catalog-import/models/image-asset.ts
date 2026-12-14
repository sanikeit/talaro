import { model } from "@medusajs/framework/utils"

export const ImageAsset = model
  .define("catalog_image_asset", {
    id: model.id({ prefix: "cias" }).primaryKey(),
    content_hash: model.text().unique().searchable(),
    source_url: model.text().nullable(),
    image_url: model.text(),
    thumbnail_url: model.text().nullable(),
    image_file_key: model.text().nullable(),
    thumbnail_file_key: model.text().nullable(),
    mime_type: model.text(),
    bytes: model.number(),
    thumbnail_bytes: model.number().nullable(),
    width: model.number().nullable(),
    height: model.number().nullable(),
  })
  .indexes([
    {
      name: "idx_catalog_image_asset_hash",
      on: ["content_hash"],
      where: "deleted_at IS NULL",
    },
  ])

export default ImageAsset