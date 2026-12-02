import type { MedusaRequest, MedusaResponse, MedusaNextFunction } from "@medusajs/framework/http";

// Keep the underlying Medusa modules for catalog/pricing and dashboard compatibility.
// Disable every HTTP entry into the buyer transaction lifecycle, including existing
// carts, manual payments, split orders, transfers, returns and payment webhooks.
const transactionPath = /^\/(?:store\/(?:carts|checkout|orders|order-groups|order-edits|payment-collections|payment-providers|payment-sessions|payments|shipping-options|fulfillments|returns|return-reasons|claims|exchanges|customers\/[^/]+\/(?:orders|order-groups|payment-methods))(?:\/|$)|hooks\/payment(?:\/|$))/i;

// Customer reads AND profile/address mutations can expand relations in their
// response. Reject order selectors before Medusa's allowed-field validator;
// removing them only from our client does not protect direct API requests.
function requestsOrderFields(fields: unknown): boolean {
  if (fields === undefined) return false;
  if (Array.isArray(fields)) return fields.some(requestsOrderFields);
  if (typeof fields !== "string") return true;
  return fields.split(",").some(field => {
    const selector = field.trim().replace(/^[+*-]+(?=\w)/, "");
    return /^(?:orders(?:\.|$)|[+*-]+$)/i.test(selector);
  });
}

export function rejectStoreCommerce(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
): void {
  const expandsOrders = /^\/store\/customers(?:\/|$)/i.test(req.path) &&
    requestsOrderFields(req.query.fields);
  const writesReview = /^\/store\/reviews(?:\/|$)/i.test(req.path) &&
    !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
  if (!transactionPath.test(req.path) && !expandsOrders && !writesReview) {
    next();
    return;
  }
  res.status(404).json({
    type: "not_found",
    message: "Talaro connects buyers with local sellers. Platform transactions are unavailable.",
  });
}
