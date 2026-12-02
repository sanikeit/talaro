import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createHoldWorkflow } from "../../../workflows/holds";

// Capability probe for clients. The POST handler below implements hold creation;
// this endpoint does not expose buyer details or create a reservation.
export const GET = async (
  _req: MedusaRequest,
  res: MedusaResponse<{ available: boolean }>,
): Promise<void> => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ available: true });
};

function normalizeIndianPhone(input: string): string | null {
  const cleaned = String(input)
    .trim()
    .replace(/[\s\-\(\)]/g, "");
  let tenDigits = "";
  if (/^\+91[0-9]{10}$/.test(cleaned)) {
    tenDigits = cleaned.slice(3);
  } else if (/^91[0-9]{10}$/.test(cleaned)) {
    tenDigits = cleaned.slice(2);
  } else if (/^0[0-9]{10}$/.test(cleaned)) {
    tenDigits = cleaned.slice(1);
  } else if (/^[0-9]{10}$/.test(cleaned)) {
    tenDigits = cleaned;
  } else {
    return null;
  }
  return `+91${tenDigits}`;
}

export const POST = async (
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> => {
  const body = req.body as Record<string, any> | undefined;
  if (!body) {
    res.status(400).json({ message: "Request body is required." });
    return;
  }

  const { offer_id, buyer_phone, buyer_name } = body;

  if (!offer_id || typeof offer_id !== "string" || !offer_id.trim()) {
    res.status(400).json({ message: "Field 'offer_id' is required." });
    return;
  }

  if (!buyer_phone || typeof buyer_phone !== "string" || !buyer_phone.trim()) {
    res.status(400).json({ message: "Field 'buyer_phone' is required." });
    return;
  }

  const normalizedPhone = normalizeIndianPhone(buyer_phone);
  if (!normalizedPhone) {
    res.status(400).json({
      message: "Invalid phone number. Must be a 10-digit Indian mobile number.",
    });
    return;
  }

  if (
    buyer_name !== undefined &&
    (typeof buyer_name !== "string" || buyer_name.length > 100)
  ) {
    res
      .status(400)
      .json({ message: "Buyer name must be at most 100 characters." });
    return;
  }
  const buyerDisplayName = buyer_name?.trim() || "Buyer";
  const {
    result: { hold, offer },
  } = await createHoldWorkflow(req.scope).run({
    input: {
      offer_id: offer_id.trim(),
      buyer_phone: normalizedPhone,
      buyer_name: buyerDisplayName,
    },
  });
  const { token, seller_token } = hold;

  // 6. Build WhatsApp deep-link
  const backendUrl =
    process.env.MEDUSA_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:9000";
  const storefrontUrl = process.env.STOREFRONT_URL || "http://localhost:8000";

  const priceObj =
    offer.prices?.find((p: any) => p.currency_code?.toLowerCase() === "inr") ||
    offer.prices?.[0];
  const priceFormatted = priceObj
    ? Math.round(priceObj.amount).toString()
    : "N/A";
  const sellerName = offer.seller?.name || "Shop Owner";
  const productTitle = offer.product?.title || "Product";

  const confirmUrl = `${backendUrl}/public/holds/action/${seller_token}?action=confirm`;
  const rejectUrl = `${backendUrl}/public/holds/action/${seller_token}?action=reject`;

  const messageText = `Hi ${sellerName}, I'd like to request a 24h courtesy hold on:
📦 ${productTitle}
💰 ₹${priceFormatted}
👤 Buyer: ${buyerDisplayName} (${normalizedPhone})

👉 Seller: open a link and confirm your choice:
✅ Hold for 24h: ${confirmUrl}
❌ Cannot hold: ${rejectUrl}`;

  const sellerPhoneRaw = offer.seller?.phone || "919999999999";
  const sellerPhoneDigits = sellerPhoneRaw.replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${sellerPhoneDigits}?text=${encodeURIComponent(
    messageText,
  )}`;

  res.status(201).json({
    id: hold.id,
    status: hold.status,
    token: hold.token,
    seller_token: hold.seller_token,
    requested_at: hold.requested_at,
    expires_at: hold.expires_at,
    whatsapp_url: whatsappUrl,
    pass_url: `${storefrontUrl}/h/${token}`,
  });
};
