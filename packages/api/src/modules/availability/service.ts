import { MedusaService } from "@medusajs/framework/utils"
import { AvailabilityReport, OfferAvailability } from "./models"

export default class AvailabilityModuleService extends MedusaService({
  OfferAvailability,
  AvailabilityReport,
}) {}