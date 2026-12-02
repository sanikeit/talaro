import { createRequire } from "node:module";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import middlewareConfig from "../../api/middlewares";
import { rejectStoreCommerce } from "../connector-only";

// Exercise the same Express routing used by Medusa, including case-insensitive
// paths, query strings, all verbs and short-circuiting downstream handlers.
const medusaRequire = createRequire(require.resolve("@medusajs/medusa/package.json"));
const express = medusaRequire("express");
const blocked = [
  "/store/carts", "/store/carts/", "/store/carts/cart_old", "/store/carts/cart_old/complete",
  "/store/carts/cart_old/line-items", "/store/carts/cart_old/customer",
  "/store/carts/cart_old/shipping-methods", "/store/checkout",
  "/store/payment-collections", "/store/payment-collections/pay_old/payment-sessions",
  "/store/carts/cart_old/payment-sessions", "/store/payment-sessions",
  "/store/payment-providers?region_id=reg_in", "/store/payments/pay_old",
  "/store/orders", "/store/orders/order_old/transfer/request",
  "/store/order-groups/og_old", "/store/customers/me/orders",
  "/store/customers/me/order-groups", "/store/customers/me/payment-methods",
  "/store/returns", "/store/return-reasons", "/store/shipping-options",
  "/store/fulfillments",
  "/STORE/CARTS/cart_old/complete", "/hooks/payment/stripe_stripe",
  "/store/customers/me?fields=*orders",
  "/store/customers/me?fields=%2Borders",
  "/store/customers/me?fields=id,orders.items",
  "/store/customers/me?fields=%20*orders%20",
  "/store/customers/me?fields=*",
  "/store/customers/me?fields[]=id&fields[]=orders",
  "/store/customers/me?fields=id&fields=*orders",
  "/store/customers/me/addresses?fields=*orders",
  "/store/customers/me/addresses/addr_1?fields=orders.*",
  "/store/customers?fields=*orders",
  "/STORE/CUSTOMERS/ME/?fields=*orders",

];
const preserved = [
  "/store/products", "/store/offers", "/store/sellers", "/store/sellers/shop",
  "/store/collections", "/store/product-categories",
  "/store/regions", "/store/customers/me", "/store/customers/me/addresses",
  "/public/products", "/public/sellers", "/public/seller-requests",
  "/public/holds", "/public/holds/pass/cancel", "/public/holds/action/token",
  "/vendor/holds/hold_id/confirm", "/vendor/holds/hold_id/pickup",
  "/vendor/sellers", "/vendor/offers", "/admin/products", "/health",
  "/store/cartsmith", "/store/products/orders",
  "/store/customers/me?fields=id,email,*addresses",
  "/store/customers/me?fields=%2Baddresses.city",
  "/store/customers/me/addresses?fields=id,city",
  "/store/products?fields=*orders",

];
const downstream = jest.fn((_req, res) => res.status(200).json({ reached: true }));
const app = express();
const boundary = middlewareConfig.routes?.find(route => route.matcher === "/");
if (!boundary?.middlewares) throw new Error("Connector middleware registration is missing");
expect(boundary.middlewares).toContain(rejectStoreCommerce);
expect(boundary.methods).toBeUndefined();
app.use(boundary.matcher, ...boundary.middlewares);
app.use(downstream);

// Run real Express URL/query parsing and middleware without binding a port.
// ServerResponse supplies Node's actual header/status behavior; only its final
// write is captured, so this works inside sandboxes that forbid sockets.
function request(url: string, method: string) {
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const req = new IncomingMessage(new Socket());
    req.url = url;
    req.method = method;
    const res = new ServerResponse(req);
    res.end = ((body?: string | Buffer) => {
      resolve({ status: res.statusCode, body: body ? JSON.parse(String(body)) : null });
      return res;
    }) as typeof res.end;
    app.handle(req, res, reject);
  });
}
beforeEach(() => downstream.mockClear());

describe.each(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])("%s", method => {
  test.each(blocked)("rejects %s before commerce handlers", async path => {
    const response = await request(path, method);
    expect(response.status).toBe(404);
    if (method !== "HEAD") expect(response.body).toMatchObject({ type: "not_found" });
    expect(downstream).not.toHaveBeenCalled();
  });
  test.each(preserved)("preserves %s", async path => {
    const response = await request(path, method);
    expect(response.status).toBe(200);
    expect(downstream).toHaveBeenCalledTimes(1);
  });
});

for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
  test(`${method} cannot submit or change a review`, async () => {
    const response = await request("/store/reviews", method);
    expect(response.status).toBe(404);
    expect(downstream).not.toHaveBeenCalled();
  });
}
for (const method of ["GET", "HEAD", "OPTIONS"]) {
  test(`${method} preserves historical review reads/preflight`, async () => {
    expect((await request("/store/reviews", method)).status).toBe(200);
    expect(downstream).toHaveBeenCalledTimes(1);
  });
}
