import { Module } from "@medusajs/framework/utils"
import ListingModerationModuleService from "./service"

export const LISTING_MODERATION_MODULE = "listing_moderation"

export default Module(LISTING_MODERATION_MODULE, {
  service: ListingModerationModuleService,
})