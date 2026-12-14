import { model } from "@medusajs/framework/utils"

export const OfferAvailability = model
  .define("offer_availability", {
    id: model.id({ prefix: "oav" }).primaryKey(),
    offer_id: model.text().unique().searchable(),
    seller_id: model.text().searchable(),
    last_confirmed_at: model.dateTime(),
    status: model.text().default("green"), // green | yellow | red
    report_count: model.number().default(0),
    last_reported_at: model.dateTime().nullable(),
  })
  .indexes([
    {
      name: "idx_offer_availability_seller",
      on: ["seller_id"],
      where: "deleted_at IS NULL",
    },
    {
      name: "idx_offer_availability_status",
      on: ["status", "last_confirmed_at"],
      where: "deleted_at IS NULL",
    },
  ])

export default OfferAvailability