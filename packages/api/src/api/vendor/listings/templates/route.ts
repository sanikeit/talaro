import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ATTRIBUTE_LABELS,
  CATEGORY_TEMPLATES,
} from "../../../../utils/listing-catalog"

export const GET = async (
  _req: MedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  res.json({
    categories: CATEGORY_TEMPLATES,
    attributes: ATTRIBUTE_LABELS,
  })
}
