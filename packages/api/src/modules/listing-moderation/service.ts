import { MedusaService } from "@medusajs/framework/utils"
import { ListingModerationAction } from "./models"

export default class ListingModerationModuleService extends MedusaService({
  ListingModerationAction,
}) {}