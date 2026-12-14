import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { holdSellerContext } from "../../../../utils/hold-seller-context"
import { listImportDrafts } from "../import-service"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const drafts = await listImportDrafts(req.scope, sellerId)
  res.json({ drafts: drafts || [] })
}