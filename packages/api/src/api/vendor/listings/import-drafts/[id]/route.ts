import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { holdSellerContext } from "../../../../../utils/hold-seller-context"
import { approveImportDraft, discardImportDraft } from "../../import-service"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  const memberId = (req as any).auth_context?.actor_id
  if (!memberId) {
    res.status(401).json({ message: "Seller member context required." })
    return
  }

  try {
    const result = await approveImportDraft(
      req.scope,
      sellerId,
      memberId,
      req.params.id,
      (req.body || {}) as Record<string, unknown>
    )
    res.status(201).json({ listing: result })
  } catch (err) {
    res.status(400).json({
      message:
        err instanceof Error ? err.message : "Could not approve import draft.",
    })
  }
}

export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  try {
    await discardImportDraft(req.scope, sellerId, req.params.id)
    res.json({ ok: true })
  } catch (err) {
    res.status(400).json({
      message:
        err instanceof Error ? err.message : "Could not discard import draft.",
    })
  }
}