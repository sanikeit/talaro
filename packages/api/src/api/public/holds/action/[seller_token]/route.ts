import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { randomBytes, timingSafeEqual } from "crypto";
import { SELLER_HOLD_MODULE } from "../../../../../modules/seller-hold";
import { transitionHoldWorkflow } from "../../../../../workflows/holds";

export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function renderPage(hold: any, title: string, nonce: string) {
  const actionable =
    hold.status === "requested" && new Date(hold.expires_at) > new Date();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Courtesy hold — Talaro</title><style>
  *{box-sizing:border-box}body{margin:0;padding:24px;background:#f9fafb;color:#111827;font:16px/1.5 system-ui,sans-serif}
  main{max-width:460px;margin:32px auto;padding:28px;background:white;border:1px solid #e5e7eb;border-radius:16px;overflow-wrap:anywhere}
  h1{font-size:24px}label,input,button{display:block;width:100%}input,button{padding:12px;margin:10px 0;border:1px solid #d1d5db;border-radius:8px;font:inherit}
  button{background:#166534;color:white;cursor:pointer}button[value=reject]{background:#fff;color:#991b1b}a{color:#2563eb}
  </style></head><body>
  <main><h1>Courtesy hold request</h1><p>${escapeHtml(title)}</p><p>Buyer: ${escapeHtml(hold.buyer_name)} (${escapeHtml(hold.buyer_phone)})</p>
  <p>Status: ${escapeHtml(hold.status)}</p><p>${escapeHtml(hold.rejection_reason)}</p>
  ${
    actionable
      ? `<p>Please choose whether you can set this item aside for 24 hours. No payment is collected.</p>
  <form method="post" action="/public/holds/action/${encodeURIComponent(hold.seller_token)}">
    <input type="hidden" name="csrf" value="${escapeHtml(nonce)}">
    <label>Reason (optional) <input name="reason" maxlength="500"></label>
    <button name="action" value="confirm" type="submit">Confirm 24-hour hold</button>
    <button name="action" value="reject" type="submit">Decline hold</button>
  </form>`
      : "<p>This request has been processed or its response window has ended.</p>"
  }
  <a href="/seller">Seller dashboard</a></main></body></html>`;
}
function headers(res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
}
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  headers(res);
  const service = req.scope.resolve(SELLER_HOLD_MODULE) as any;
  const [hold] = await service.listStockHolds({
    seller_token: req.params.seller_token,
  });
  if (!hold) {
    res.status(404).send("Hold not found.");
    return;
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "offer",
    fields: ["product.title"],
    filters: { id: hold.offer_id },
  });
  const nonce = randomBytes(32).toString("hex");
  res.setHeader(
    "Set-Cookie",
    `hold_csrf=${nonce}; Path=/public/holds/action/; HttpOnly; SameSite=Strict${req.secure ? "; Secure" : ""}; Max-Age=900`,
  );
  res
    .type("html")
    .send(renderPage(hold, data[0]?.product?.title || "Item", nonce));
};
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  headers(res);
  const body = req.body as any;
  const cookie = req.headers.cookie
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("hold_csrf="))
    ?.slice(10);
  if (
    !cookie ||
    !/^[a-f0-9]{64}$/.test(cookie) ||
    typeof body?.csrf !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.csrf) ||
    cookie.length !== body.csrf.length ||
    !timingSafeEqual(Buffer.from(cookie), Buffer.from(body.csrf))
  ) {
    res.status(403).send("Please reopen the action link and submit the form.");
    return;
  }
  if (!["confirm", "reject"].includes(body.action)) {
    res.status(400).send("Invalid action.");
    return;
  }
  await transitionHoldWorkflow(req.scope).run({
    input: {
      seller_token: req.params.seller_token,
      action: body.action,
      reason: body.reason,
    },
  });
  res.redirect(
    303,
    `/public/holds/action/${encodeURIComponent(req.params.seller_token)}`,
  );
};
