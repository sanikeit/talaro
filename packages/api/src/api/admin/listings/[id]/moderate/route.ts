import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getAdminListing,
  moderateAdminListing,
} from "../../moderation-service"

function adminId(req: AuthenticatedMedusaRequest): string {
  return (
    (req as any).auth_context?.actor_id ||
    (req as any).user?.id ||
    "admin"
  )
}

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  try {
    const result = await moderateAdminListing(
      req.scope,
      req.params.id,
      req.body,
      adminId(req)
    )
    res.json(result)
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not moderate listing."
    res.status(message === "Listing not found." ? 404 : 400).json({ message })
  }
}

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const result = await getAdminListing(req.scope, req.params.id)
  if (!result) {
    res.status(404).json({ message: "Listing not found." })
    return
  }
  res.json(result)
}