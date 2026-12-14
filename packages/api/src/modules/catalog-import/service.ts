import { MedusaService } from "@medusajs/framework/utils"
import ImageAsset from "./models/image-asset"
import ImportDraft from "./models/import-draft"
import SourceRecord from "./models/source-record"

export default class CatalogImportModuleService extends MedusaService({
  ImageAsset,
  ImportDraft,
  SourceRecord,
}) {}