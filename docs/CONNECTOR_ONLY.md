# Connector-only commerce boundary

Talaro supports local discovery, seller applications, WhatsApp contact and
24-hour courtesy holds. Deals and payments take place directly with the seller.

## Enforcement

The storefront has no cart, checkout, payment, order confirmation, order history
or return routes, cart context, cart cookies or transaction server actions.
Product and offer pages lead to seller profiles only when the offer has a price,
stock and a seller handle. Otherwise the primary control is disabled and displays
"Not available" or "Out of stock". The existing public seller,
search, application and hold flows remain available.

`packages/api/src/utils/connector-only.ts` is registered as global middleware in
`src/api/middlewares.ts`, before inherited route handlers. Every HTTP method is
rejected with 404 for these Store API resource trees:

- carts (including completion, line items, transfers and shipping methods)
- checkout, orders, order groups and order edits
- payments, payment collections and payment providers
- shipping options, returns, return reasons, claims and exchanges
- customer order history

Payment callbacks under `/hooks/payment` are also rejected. A valid publishable
key, customer session or pre-existing cart does not enable these operations.
Framework authentication/key checks may reject a request before this middleware.

Customer `fields` selectors that request `orders`, nested order fields or broad
wildcards are also rejected on the entire `/store/customers` tree, including
profile/address mutations that return expanded customer data. Ordinary profile
and address selectors remain available. This prevents direct callers from using
`GET /store/customers/me?fields=*orders` to bypass the order-route block.

The legacy TalkJS inbox, chat controls/providers and direct dependencies are
removed. WhatsApp is the supported contact channel. Writes to `/store/reviews`
and its descendants are disabled; historical review reads and preflight remain
available. There is no new rating or transaction workflow.

Medusa's underlying modules and transitive dependencies remain installed because
Mercur catalog, pricing, inventory and dashboard modules depend on them. No
external payment provider is configured. This is an HTTP product boundary, not
an attempt to remove Medusa's internal workflows or prevent trusted server code
from invoking them. Admin/operator APIs are retained; vendor transaction routes
remain blocked by the existing vendor policy. No historical data is deleted.

## Verification

- `cd packages/api && bun run test:unit -- connector-only --watchman=false` exercises the guard
  through Express in-process (no listening sockets), across seven methods, including old-cart completion and
  payment sessions. Allowed discovery, account, admin/vendor and hold paths must
  reach downstream handlers; blocked paths must never reach them.
- `cd apps/storefront && bun run test:connector` renders availability controls
  and checks deleted routes, transaction calls/dependencies and retained public flows.
- `bun run lint` and `bun run check-types` in the storefront now have checked-in
  configuration/scripts; they expose existing failures rather than suppressing them.
- Run storefront and API builds and TypeScript checks in a fully installed
  checkout. Existing repository-wide type errors are independent of this guard.

When upgrading Medusa/Mercur, audit new Store API resources for additional
transaction entry points and extend the guard and regression cases together.

### Validation after audit fixes

- 392 in-process Express cases passed inside the sandbox, including customer
  field expansions, review writes and preserved paths. No localhost port or
  elevated test permissions are needed.
- Eight rendered offer-contact tests and the storefront boundary checks passed.
- Storefront production build passed; generated routes exclude the removed inbox
  as well as cart, checkout, order and return pages.
- API build and standalone TypeScript check passed.
- Next core-web-vitals lint passed for changed files with the checked-in config.
  Full storefront lint now runs and reports 11 existing errors and four warnings
  in unrelated components/hooks (mostly state updates in effects).
- Standalone storefront TypeScript checking reports 37 existing errors (React
  type-version conflicts, untyped SDK routes and existing components). The
  production Next config still skips type errors; a successful build does not
  imply a clean type check.

### Integration scope

These changes are isolated on `codex/connector-only`. Main's uncommitted design
edits have not been merged or modified. When reconciling them, keep the deleted
commerce files deleted, retain main's branding/dark-mode/preconnect changes in
shared files, remove both blog and commerce barrel exports, and preserve the
`talaro-marketplace` workspace name while dropping Stripe and TalkJS dependencies.
Use the shared offer-contact component in all three offer views, with INR prices
and explicit "Not available" labels.

The separately reported CORS reflection, production secret/CORS defaults and
persistent upload storage concerns remain outside this connector-only change.
They require their own configuration/deployment validation; this change does
not claim to resolve them.
