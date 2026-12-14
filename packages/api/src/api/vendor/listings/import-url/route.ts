import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { holdSellerContext } from "../../../../utils/hold-seller-context"
import { applyRateLimit } from "../../../../utils/rate-limiter"
import { importListingFromUrl } from "../import-service"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
): Promise<void> => {
  const sellerId = await holdSellerContext(req)
  if (!applyRateLimit(req, res, 10)) return

  const body = req.body as Record<string, unknown> | undefined
  try {
    const raw = body?.url
    if (typeof raw !== "string" || !raw.trim()) {
      res.status(400).json({ message: "Product URL is required." })
      return
    }
    // Some clients serialize copied URLs as `https\://...`. Normalize that
    // representation before the shared URL safety checks run.
    const normalized = raw.replace(/^(https?):\\+\/+?/i, "$1://")
    const result = await importListingFromUrl(req.scope, sellerId, normalized)
    res.status(201).json(result)
  } catch (err) {
    res.status(400).json({
      message:
        err instanceof Error ? err.message : "Could not import this product URL.",
    })
  }
}
