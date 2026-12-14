import { model } from "@medusajs/framework/utils"

export const AvailabilityReport = model
  .define("availability_report", {
    id: model.id({ prefix: "arp" }).primaryKey(),
    offer_id: model.text().searchable(),
    seller_id: model.text().searchable(),
    reason: model.text().nullable(),
    reporter_fingerprint: model.text().nullable(),
    status: model.text().default("open"), // open | resolved
    resolved_at: model.dateTime().nullable(),
  })
  .indexes([
    {
      name: "idx_availability_report_offer_status",
      on: ["offer_id", "status"],
      where: "deleted_at IS NULL",
    },
  ])

export default AvailabilityReport