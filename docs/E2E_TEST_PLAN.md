# Talaro end-to-end test plan

This plan follows the product's connector-only model. A buyer discovers a local item, contacts the seller, and may request a 24-hour courtesy hold. There is no basket, payment, shipping, order-history, or returns flow.

## Test layers

| Layer | Purpose | Command |
| --- | --- | --- |
| Browser UI contract | Verifies the visible seller, administrator, and buyer journeys. The API is mocked at the browser boundary, so the suite is deterministic and never contacts Railway or a retailer. | `cd apps/vendor && bun run test:e2e`, `cd apps/admin && bun run test:e2e`, `cd apps/storefront && bun run test:e2e` |
| API unit and workflow tests | Verifies validation, ownership, state transitions, catalog filtering, availability, holds, and import handling. | `cd packages/api && bun test` |
| Seeded system test | Runs the browser against a disposable Medusa database and a running API. It proves cross-service persistence and must never target Railway production. | CI-only, after a disposable database fixture is added. |

Browser mocks are deliberate: retailer scraping and database seeds are nondeterministic, while these tests must verify what a seller sees and does. API unit tests cover the business rules below; the final seeded suite will connect both layers.

## Current browser coverage

`apps/vendor/e2e/seller-flows.spec.ts` covers these seller journeys:

1. Create a manual listing with category attributes and a fixed INR price.
2. Import a normal supplier link, review the draft, amend its price, and save it.
3. Enter a retailer URL that cannot be imported and receive an actionable assisted-capture fallback while retaining the manual form.
4. Discard an import draft without creating a listing.
5. View the filtered Talaro catalog and move to stock confirmation.
6. Confirm stock and see the refreshed availability state.
7. Confirm a courtesy hold and filter it by its new state.

The import case also checks Markdown links and escaped HTTP(S) protocols because product URLs are commonly pasted from messages or JSON.

`apps/admin/e2e/admin-flows.spec.ts` covers these administrator journeys:

1. Approve a pending seller application, remove it from the pending queue, and show its single-use invite code.
2. Require a moderation reason before hiding a listing, then submit the correct moderation payload.

`apps/storefront/e2e/storefront-flows.spec.ts` covers these buyer and applicant journeys:

1. Discover a verified local shop, visit its storefront, see published inventory, use the seller WhatsApp contact link, and search the same stock by city.
2. Request a 24-hour courtesy hold and load the resulting buyer pass without any cart or payment step.
3. See inline validation on an incomplete seller application, then submit valid storefront proof and receive a confirmation.

## Required seeded system journeys

### Buyer storefront

| Journey | Acceptance result |
| --- | --- |
| Local discovery | Home, sellers, seller detail, category, product, and search show only public Talaro listings. |
| Seller contact | A product page exposes the configured seller contact action and does not expose cart, payment, shipping, returns, or fake purchase actions. |
| Courtesy hold request | A buyer submits valid contact details, receives a pass URL, and duplicate/rate-limited requests receive a clear response. |
| Hold pass | A valid token shows its state; cancelled, expired, and unknown tokens have readable error states. |
| Unavailable report | A buyer can report an unavailable listing once; the seller sees the count and the listing's availability changes according to policy. |
| Seller application | A valid public seller request is stored once, validation errors stay next to their fields, and a duplicate request has a clear result. |

### Seller portal

| Journey | Acceptance result |
| --- | --- |
| Authentication | Invalid credentials remain on login with an error; valid seller credentials reach the portal; protected API calls include seller identity. |
| Listing lifecycle | Create, import, approve, edit, and delete operate only on that seller's listing and immediately affect catalog visibility. |
| Import resilience | Supported pages produce reviewable drafts. Blocked pages show the assisted path; no CAPTCHA or retailer protection is bypassed. |
| Stock | Catalog rows link to stock confirmation. Confirmation records a timestamp and listing-specific state. Missing stock-location infrastructure never produces a 500. |
| Holds | Seller can confirm, reject with a reason, and mark pickup only for its own open hold; each transition changes the public hold pass. |

### Admin portal

| Journey | Acceptance result |
| --- | --- |
| Authentication and authorization | Unauthenticated requests receive 401; non-admin users cannot approve requests or moderate listings. |
| Seller application review | Admin can list, approve, and reject a seller request. Approval creates the seller/invite exactly once; rejection records the reason. |
| Listing moderation | Admin can list only Talaro listings, inspect a listing, publish or hide it, and the storefront updates accordingly. |

## Cross-panel data contract

Every seeded system test must assert the whole chain, not only an HTTP status:

1. Seller creates or approves a listing.
2. Vendor catalog and stock pages show that listing, with no generic Mercur demo products.
3. Admin moderation changes its public state.
4. Storefront search, seller, and product pages reflect only the permitted state.
5. Buyer requests a hold.
6. Seller transitions the hold.
7. Buyer hold pass reflects the same transition and expiry data.

## Non-functional checks

- Run the browser suite in Chromium at desktop and mobile widths.
- Fail on page JavaScript errors, unhandled API 4xx/5xx responses, broken images, and WCAG AA contrast violations in changed screens.
- Capture a trace, screenshot, and video only on a failed retry.
- Keep test data isolated with a per-run seller, product, offer, hold, and request prefix.
