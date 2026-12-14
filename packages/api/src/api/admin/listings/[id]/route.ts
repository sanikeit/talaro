import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getAdminListing,
  listModerationActions,
} from "../moderation-service"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  try {
    const result = await getAdminListing(req.scope, req.params.id)
    if (!result) {
      res.status(404).json({ message: "Listing not found." })
      return
    }
    const actions = await listModerationActions(req.scope, req.params.id)
    res.json({ ...result, actions })
  } catch (err) {
    res.status(400).json({
      message: err instanceof Error ? err.message : "Could not load listing.",
    })
  }
}