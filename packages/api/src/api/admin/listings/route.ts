import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listAdminListings } from "./moderation-service"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  try {
    const listings = await listAdminListings(req.scope, {
      q: typeof req.query.q === "string" ? req.query.q : undefined,
      status: typeof req.query.status === "string" ? req.query.status : "all",
    })
    res.json({ listings, count: listings.length })
  } catch (err) {
    res.status(400).json({
      message: err instanceof Error ? err.message : "Could not load listings.",
    })
  }
}