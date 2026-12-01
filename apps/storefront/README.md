# Talaro storefront

Talaro is a local discovery and seller-contact service. Buyers browse products,
compare INR offers, visit verified seller pages and contact shops on WhatsApp.
Courtesy holds use `/public/holds` and `/h/[token]`; they do not create carts,
reserve Medusa inventory, collect payments or generate orders.

## Development

From the repository root, install dependencies with `bun install`. Copy
`.env.template` to `.env.local` in this directory, then run `bun run dev` here
(port 8000). The API defaults to port 9000. No payment-provider key is needed.

## Connector-only boundary

Inherited cart, checkout, order confirmation/history and return routes, server
actions, cart context and Stripe components have been removed. Product and offer
controls lead to seller pages. The API rejects buyer transaction endpoints for
all HTTP methods, so old carts and direct Store API calls cannot bypass the UI.
See [the boundary and verification guide](../../docs/CONNECTOR_ONLY.md).

Run `node scripts/verify-connector-only.mjs` to check the storefront boundary.
