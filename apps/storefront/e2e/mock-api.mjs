import http from "node:http"

const seller = { id: "seller_1", name: "Apex Tools", handle: "apex-tools", description: "Local power-tool supplier.", logo: null, banner: null, city: "Pune", pincode: "411001", phone: "919876543210", whatsapp_phone: "919876543210", verification_tier: "verified", created_at: "2025-01-01T00:00:00.000Z" }
const product = {
  id: "product_1", title: "Makita cordless drill", description: "18V cordless drill for local pickup.", thumbnail: null, image_url: null,
  variants_count: 1, offers_count: 1, min_price: 3999, max_price: 3999, currency: "inr", price_mode: "fixed", price_amount: 3999,
  attributes: { brand: "Makita" }, seller,
  offers: [{ id: "offer_1", price: 3999, currency: "inr", stock_status: "in_stock", availability_state: "green", last_confirmed_at: "2026-12-19T00:00:00.000Z" }],
}
const send = (res, code, data) => res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" }).end(JSON.stringify(data))

http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {})
  const url = new URL(req.url, "http://127.0.0.1:9010")
  if (url.pathname === "/health") return send(res, 200, { ok: true })
  if (url.pathname === "/store/regions") return send(res, 200, { regions: [{ id: "reg_inr", currency_code: "inr", countries: [{ iso_2: "in" }] }] })
  if (url.pathname === "/public/sellers") return send(res, 200, { sellers: [seller], count: 1 })
  if (url.pathname === "/public/sellers/apex-tools") return send(res, 200, { seller, products: [product] })
  if (url.pathname === "/public/products") return send(res, 200, { products: [product], count: 1 })
  if (url.pathname === "/public/seller-requests" && req.method === "POST") return send(res, 201, { seller_request: { id: "request_1" } })
  if (url.pathname === "/public/holds" && req.method === "POST") return send(res, 201, { token: "hold_1", expires_at: "2027-01-01T00:00:00.000Z" })
  if (url.pathname === "/public/holds/hold_1") return send(res, 200, {
    id: "hold_1", token: "hold_1", status: "requested", requested_at: "2026-12-19T00:00:00.000Z",
    expires_at: "2026-12-20T00:00:00.000Z", buyer_name: "Asha Patel", buyer_phone: "919876543210", can_cancel: true,
    product: { title: product.title, thumbnail: null, price: 3999, currency: "INR" },
    seller: { name: seller.name, handle: seller.handle, phone: seller.phone, address_line: null, city: seller.city, pincode: seller.pincode },
  })
  return send(res, 404, { message: "Not found" })
}).listen(9010, "127.0.0.1")
