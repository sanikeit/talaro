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

## Complete test catalogue

Each identifier below is a required test case. `UI` cases belong in Playwright; `API` cases run against the disposable Medusa database; `System` cases use both. A test may share setup with another case, but every acceptance result must be asserted separately.

### Public storefront and seller applications

| ID | Layer | Scenario | Acceptance result |
| --- | --- | --- | --- |
| STO-01 | System | Home inventory shelf | Shows only public listings with a complete seller and offer; malformed listing data is skipped without a page error. |
| STO-02 | System | Seller directory | Lists verified local sellers, supports city and pincode filtering, shows an empty state, and preserves filters in the URL. |
| STO-03 | System | Seller detail | Resolves a public handle, shows only that seller's public stock, and returns a readable not-found state for an unknown handle. |
| STO-04 | System | Search | Searches title and supported attributes, applies city and pincode filters together, paginates without duplicates, and reports an empty result honestly. |
| STO-05 | UI | Search form | Submits with keyboard and button, trims input, URL-encodes values, and makes filter removal and clear-all actions work. |
| STO-06 | System | Listing card | Shows INR price or price-on-request, availability, hold state, seller identity, image fallback, and safe attribute rendering. |
| STO-07 | UI | Direct seller contact | Generates a valid WhatsApp or phone link using the configured seller contact details. A seller with no contact details has no dead action. |
| STO-08 | UI | Connector-only boundary | Public pages contain no cart, checkout, payment, delivery, order-history, or returns action. |
| STO-09 | UI | Courtesy hold form validation | Requires a name and valid Indian mobile number, reports errors beside inputs, and prevents a request until valid. |
| STO-10 | System | Courtesy hold creation | A valid request creates one hold and one buyer pass URL; duplicate and rate-limited requests return an understandable response. |
| STO-11 | API | Courtesy hold abuse controls | Rejects invalid offer IDs, malformed phone numbers, stale/unavailable offers, repeated requests over policy limits, and cross-origin request bodies that fail validation. |
| STO-12 | System | Buyer pass states | Requested, confirmed, rejected, cancelled, expired, and picked-up passes show their correct message, seller contact, product, and expiry information. |
| STO-13 | API | Buyer pass access | An unknown, malformed, or revoked token does not disclose offer, buyer, or seller information. |
| STO-14 | System | Buyer cancellation | Permitted requested and confirmed holds can be cancelled once; cancellation changes the seller queue and the pass. Repeated or terminal-state cancellation fails safely. |
| STO-15 | System | Seller action links | A seller confirmation/rejection link completes only once, survives refresh, and uses CSRF protection where a form action is required. |
| STO-16 | System | Report unavailable | A buyer can report a listing once according to policy; the seller sees the report count and public availability changes as configured. |
| STO-17 | UI | Seller application validation | Requires business name, contact name, Indian phone, city, PIN code, and valid HTTP(S) proof URLs; optional GSTIN and notes remain optional. |
| STO-18 | System | Seller application submission | Stores a valid application exactly once, gives a clear duplicate/rate-limit result, and never exposes internal review data. |
| STO-19 | UI | Responsive and accessible storefront | All public flows work at desktop and mobile widths, retain visible focus, have usable names, and meet AA contrast on changed screens. |

### Seller portal: identity, listings, import, and stock

| ID | Layer | Scenario | Acceptance result |
| --- | --- | --- | --- |
| VEN-01 | UI | Authentication | Bad credentials remain on login with a useful error; a valid seller reaches the portal; logout clears access. |
| VEN-02 | API | Seller authorization | Every `/vendor/*` route rejects unauthenticated callers and prevents one seller from reading or changing another seller's data. |
| VEN-03 | System | Invite registration | A valid unused invite creates the intended seller member once. Expired, used, altered, and foreign-seller invites fail without creating an account. |
| VEN-04 | UI | Portal loading and failure states | Protected pages show a readable loading state and an actionable error for 401, 403, 404, and 5xx responses. |
| VEN-05 | System | Manual listing creation | A seller creates a title, category, attributes, description, images, price mode, INR price, and stock state; the saved listing belongs only to that seller. |
| VEN-06 | API | Listing validation | Rejects blank title, invalid category, malformed media URLs, invalid price, unsupported price mode, invalid attributes, and a request lacking seller identity. |
| VEN-07 | System | Draft lifecycle | A seller saves a draft, reloads it, edits it, publishes it, unpublishes it, and deletes it. Each state has the expected public visibility. |
| VEN-08 | System | Listing isolation | A seller cannot read, update, delete, import into, or change stock for another seller's listing or offer. |
| VEN-09 | UI | Product creation wizard | Details, organization, attributes, variants, media upload, save-draft, continue, cancel, and close actions preserve or discard data exactly as labelled. |
| VEN-10 | UI | Catalog selection | The catalog displays only Talaro-eligible products, supports search/filter/pagination, and carries the chosen product into listing creation. |
| VEN-11 | API | Product eligibility | Restricted products appear only to allowed sellers; unrestricted published products appear to all eligible sellers; a seller cannot infer another seller's pending product. |
| VEN-12 | System | URL import success | A supported public retailer URL creates a reviewable import draft, normalizes markdown/escaped URLs, permits edits, and creates no listing until saved. |
| VEN-13 | API | URL import validation | Rejects empty, non-HTTP(S), malformed, private-network, unsupported, oversized, and redirect-loop URLs without server errors. |
| VEN-14 | System | Blocked retailer import | A blocked or CAPTCHA-protected page gives the assisted-capture/manual path, retains entered data, and never claims extraction succeeded. |
| VEN-15 | API | Import safety | Import requests cannot access localhost, cloud metadata addresses, private IP ranges, or unsupported protocols; timeouts and retailer failures return a safe error. |
| VEN-16 | UI | Import draft lifecycle | A seller can review, amend, save, discard, and retry a draft. Save is idempotent and discard creates no public product or offer. |
| VEN-17 | System | Availability confirmation | Confirming stock updates the correct offer, stores confirmation time/state, and refreshes the seller catalog and public badge. |
| VEN-18 | API | Availability boundaries | An invalid offer, missing seller scope, or unknown availability state returns 4xx, never a 500. Missing stock-location configuration falls back safely. |
| VEN-19 | UI | Inventory presentation | Product, category, price mode, public state, stock status, and stale/unavailable warnings are legible and action labels match their outcomes. |
| VEN-20 | System | Seller profile/contact | Updating allowed profile/contact fields updates public seller contact safely; invalid phone or missing contact information cannot create a broken contact action. |

### Seller portal: holds and operational surfaces

| ID | Layer | Scenario | Acceptance result |
| --- | --- | --- | --- |
| VEN-21 | System | Hold queue | Shows only the signed-in seller's holds, supports status filtering, and orders open work predictably. |
| VEN-22 | System | Confirm hold | Seller confirms an open requested hold once; buyer pass becomes confirmed with the correct expiry. |
| VEN-23 | System | Reject hold | Seller must provide a usable reason where required; buyer pass becomes rejected with that reason. |
| VEN-24 | System | Mark pickup | Seller marks only a confirmed, unexpired hold as picked up; the buyer pass and queue both update. |
| VEN-25 | API | Hold transitions | Reject invalid state transitions, expired holds, repeated action submissions, and another seller's hold with 4xx and no partial write. |
| VEN-26 | UI | Hold action feedback | Every success, validation error, conflict, and network error leaves the row/page in a truthful state without duplicate controls. |
| VEN-27 | System | Legacy portal routes | Orders, payouts, promotions, campaigns, customers, reviews, reservations, locations, price lists, and customer groups either operate with real configured data or show a deliberate unavailable state. They must not show demo data, dead buttons, or 404/500 API calls. |

### Administrator portal

| ID | Layer | Scenario | Acceptance result |
| --- | --- | --- | --- |
| ADM-01 | UI | Authentication | Bad admin credentials fail visibly; valid credentials reach the dashboard; logout revokes protected access. |
| ADM-02 | API | Admin authorization | All `/admin/*` custom routes reject unauthenticated or seller-only callers; a seller cannot approve an application or moderate a listing. |
| ADM-03 | System | Application queue | Lists pending, approved, and rejected applications with correct pagination/filtering, readable dates, and empty states. |
| ADM-04 | System | Approve application | Approval is idempotent, creates/links the seller and one invite, records the reviewer outcome, and removes the request from the pending queue. |
| ADM-05 | System | Reject application | Rejection requires a reason, stores it once, cannot be applied after approval, and is visible only to authorized staff. |
| ADM-06 | API | Application review concurrency | Two administrators acting on the same pending request result in one final decision and one seller/invite at most. |
| ADM-07 | System | Listing moderation view | Lists only Talaro listings, fetches listing detail, exposes public fields safely, and shows the current moderation state. |
| ADM-08 | System | Publish moderation | Publishing a valid listing exposes it to the seller page and search; repeating publish has no duplicate side effect. |
| ADM-09 | System | Hide moderation | Hiding requires a note, removes it from every public query, retains the audit reason, and does not delete the seller's private record. |
| ADM-10 | System | Republish moderation | A hidden listing can be republished by an admin and returns to public results only after the successful action. |
| ADM-11 | API | Moderation authorization and validation | Rejects unknown listing IDs, invalid statuses, blank required notes, malicious field payloads, and cross-role requests with no partial mutation. |
| ADM-12 | UI | Admin feedback and resilience | Lists, details, confirmations, validation messages, loading skeletons, and 401/403/404/5xx states are readable and leave no misleading controls. |

### Cross-panel and public-data contracts

| ID | Layer | Scenario | Acceptance result |
| --- | --- | --- | --- |
| XPN-01 | System | Full listing lifecycle | Seller creates a draft, publishes it, admin approves it, storefront search and seller page display it, admin hides it, and both public surfaces remove it. |
| XPN-02 | System | Availability lifecycle | Seller confirms availability, the storefront shows fresh stock, a buyer reports it unavailable, and all seller/admin/public states follow the configured policy. |
| XPN-03 | System | Full hold lifecycle | Buyer requests a hold, seller confirms, buyer cancels or seller marks pickup, and every queue/pass state matches the backend record. |
| XPN-04 | System | Rejected/expired hold lifecycle | Buyer request is rejected or expires; the seller queue and buyer pass agree and no later action can revive it. |
| XPN-05 | System | Seller onboarding lifecycle | Buyer-facing seller application is approved by admin, invite is consumed by the seller, the new seller creates a listing, and that listing appears only after public approval. |
| XPN-06 | System | Data separation | Data created for seller A, seller B, a buyer, and an admin remains scoped correctly in every portal and public response. |
| XPN-07 | System | Restart and retry safety | Retrying browser navigation, form submission, webhook-like seller action links, or API request after a timeout does not create duplicate sellers, listings, holds, or moderation decisions. |
| XPN-08 | System | Failure recovery | Simulated backend timeout, retailer failure, malformed response, and database conflict show an honest recovery action; no screen silently loses data or reports false success. |

### Security, reliability, and visual regression gates

| ID | Layer | Scenario | Acceptance result |
| --- | --- | --- | --- |
| NFR-01 | API | Authentication/session handling | Cookies/tokens are not exposed in responses or logs; expired sessions are rejected; logout invalidates future protected calls. |
| NFR-02 | API | Input safety | Stored/displayed title, description, notes, reason, URL, and attribute values cannot execute script or break surrounding markup. |
| NFR-03 | API | Query safety | Search, filter, sort, limit, offset, and field-selection inputs are bounded, validated, and cannot leak hidden data. |
| NFR-04 | API | Public privacy | Public endpoints never expose buyer phone numbers, seller invite tokens, seller action tokens, internal notes, permissions, or unpublished listings. |
| NFR-05 | UI | Dead-action scan | Every visible link and button has a working destination/action or is omitted; no `#`, empty href, placeholder, or disabled-looking active control remains. |
| NFR-06 | UI | Error scan | Browser tests fail on uncaught JavaScript errors, unhandled 4xx/5xx responses, failed required images, and hydration errors introduced by a changed route. |
| NFR-07 | UI | Visual checks | Capture baseline screenshots for each changed desktop and mobile screen; block regressions in contrast, clipping, overflow, missing icons, and interactive focus state. |
| NFR-08 | System | Performance budget | Public directory, search, seller detail, hold creation, and admin/seller list pages meet agreed response and interactive-load budgets with representative seeded data. |
| NFR-09 | System | Deployment health | A fresh deployment runs migrations, answers `/health`, serves the correct API base URLs, starts each panel, and fails clearly when configuration is absent. |
| NFR-10 | System | Observability | Failed imports, moderation attempts, holds, and authorization denials leave actionable structured logs without recording credentials, tokens, or buyer contact details. |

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
