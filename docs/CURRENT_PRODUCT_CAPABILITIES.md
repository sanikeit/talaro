# Talaro: Current Product Capabilities

**Status:** implementation audit of the current repository

**Purpose:** describe what is implemented today. This document does not treat inherited Medusa or Mercur screens as Talaro product features.

For the implementation sequence, production validation, deployment requirements,
and release checklist, see [Delivery and Release Guide](./DELIVERY_AND_RELEASE_GUIDE.md).

## Product boundary

Talaro is a connector-only local marketplace. It helps buyers discover local sellers, check seller-confirmed availability, contact shops directly, and request a courtesy hold before visiting a shop.

The transaction happens directly between buyer and seller. Talaro does not process checkout or payment, create an order, arrange shipping, manage returns, or calculate seller payouts.

### Supported buyer journey

1. Browse verified, open local sellers.
2. Search listings by product keyword, city, pincode, or seller.
3. Open a seller storefront and inspect its published offers and availability.
4. Contact the seller by phone or WhatsApp.
5. Optionally request a courtesy hold with a name and Indian mobile number.
6. Receive a buyer hold pass and either wait for the seller response or cancel.
7. Pay the seller directly at the shop when collecting the item.

### Explicitly unsupported marketplace features

The following are intentionally outside Talaro's current product boundary:

- carts, checkout, digital payments, payment collection, and payment webhooks;
- orders, order groups, order editing, fulfilment, delivery, and shipment tracking;
- returns, exchanges, claims, refunds, and return reasons;
- customer order history and payment methods;
- platform commissions, seller payouts, payout accounts, promotions, campaigns, price lists, and customer groups;
- vendor stock locations, reservations, shipping profiles, shipping options, and fulfilment providers;
- platform reviews or a transaction-backed ratings workflow.

The backend enforces this boundary. Store transaction routes are rejected by `packages/api/src/utils/connector-only.ts`; unsupported vendor modules are rejected by `packages/api/src/api/middlewares.ts`.

## Architecture

| Layer | Technology and responsibility |
| --- | --- |
| API | MedusaJS v2 and MercurJS with custom modules, routes, workflows, jobs, and subscribers |
| Storefront | Next.js application for buyers and prospective sellers |
| Admin | Mercur admin dashboard at `/dashboard` |
| Seller portal | Mercur vendor dashboard at `/seller` |
| Database | PostgreSQL for Medusa/Mercur data and Talaro modules |
| File storage | Medusa local-file provider served from the backend static URL |
| Cache refresh | Optional API-to-storefront revalidation webhook |

The custom backend modules are:

| Module | Persistent records |
| --- | --- |
| `seller-invite` | seller applications and invite codes |
| `seller-referral` | referral relationships, verification tier, and invite quota |
| `seller-hold` | courtesy holds and lifecycle state |
| `availability` | offer freshness records and buyer unavailable reports |
| `catalog-import` | source records, import drafts, and mirrored image assets |
| `listing-moderation` | admin listing moderation audit actions |

## Public API and buyer functionality

All public endpoints are rate-limited and use public CORS middleware.

### Seller discovery

| Endpoint | Function |
| --- | --- |
| `GET /public/sellers` | Lists open sellers. Supports `city`, `pincode`, `limit`, and `offset`. Returns profile, location, contact, WhatsApp number, and verification tier. |
| `GET /public/sellers/:handle` | Returns one public seller storefront with its published offers, price mode, category, attributes, and availability. Non-open sellers return 404. |
| `GET /public/products` | Searches public listings. Supports `q`, `seller_handle`, `city`, `pincode`, `limit`, and `offset`. |

Public listings require an INR offer price or an explicit Talaro `price on request` configuration. Generic legacy offers with no INR price are not exposed.

### Seller application

`POST /public/seller-requests` accepts a shop application. It requires business name, contact name, Indian mobile number, city, pincode, storefront-photo URL, and bill-book-photo URL. GSTIN and notes are optional.

The endpoint normalizes phone numbers to `+91` format, limits a phone number to three applications per hour, creates a `pending` request, and returns only the request identifier, status, and creation time.

### Availability and buyer reports

`POST /public/offers/:offer_id/report-unavailable` records an unavailable report. A fresh green offer becomes yellow on the first report. Seller confirmation later resolves open reports.

Availability is a freshness signal, not quantity tracking:

| State | Meaning |
| --- | --- |
| Green | Seller recently confirmed the offer is available. |
| Yellow | A buyer reported it unavailable or seller confirmation is required. |
| Red | The seller has not confirmed in the freshness window. It is unconfirmed, not necessarily out of stock. |

### Courtesy holds

| Endpoint | Function |
| --- | --- |
| `GET /public/holds` | Capability probe. |
| `POST /public/holds` | Creates a buyer hold request. |
| `GET /public/holds/:token` | Returns the buyer hold pass. |
| `POST /public/holds/:token/cancel` | Cancels a requested or confirmed hold. |
| `GET /public/holds/action/:seller_token` | Renders the seller action page reached from WhatsApp. |
| `POST /public/holds/action/:seller_token` | Confirms or rejects the hold from that page. |

A hold requires a valid offer, a normalized Indian mobile number, and a buyer name of at most 100 characters. The offer must be attached to a published product, belong to an open seller, and have an INR price.

```text
requested --seller confirms--> confirmed --seller marks pickup--> picked_up
     |                            |
     |                            +--time expires--> expired
     +--seller rejects----------> rejected
     +--buyer cancels-----------> cancelled
     +--time expires------------> expired
```

Operating rules:

- a new request expires after four hours;
- seller confirmation extends it to 24 hours from confirmation;
- one offer can have only one active hold at a time;
- a buyer can have at most two active holds and three requests per day;
- PostgreSQL advisory locks enforce those limits across API replicas;
- a scheduled job expires stale holds every 15 minutes;
- hold creation returns a buyer-pass URL and a WhatsApp deep link with seller confirm/reject links.

## Seller lifecycle

### Application, approval, and registration

1. A prospective seller submits `POST /public/seller-requests`.
2. An admin reviews it using `GET /admin/seller-requests`.
3. The admin approves or rejects it.
4. Approval creates a single-use invite code valid for 14 days.
5. The seller registers through `POST /vendor/sellers`, sending the invite as `x-invite-code`.
6. The workflow consumes the invite, creates referral data, carries city/pincode/contact data from the application, creates framework-required seller configuration, and auto-approves sellers whose approved application has both proofs.

| Endpoint | Function |
| --- | --- |
| `GET /admin/seller-requests` | Lists applications, filtered by status; default is `pending`. |
| `POST /admin/seller-requests/:id/approve` | Approves the application and returns a seller invite code. |
| `POST /admin/seller-requests/:id/reject` | Rejects a pending application. A reason of at least five characters is required. |
| `GET /vendor/sellers` | Returns the authenticated member's seller memberships. |
| `POST /vendor/sellers` | Creates a seller account from a valid invite. |

### Seller referrals

`POST /vendor/invites` lets an eligible seller create a single-use referral invite. Eligibility requires a verified seller at least 30 days old with at least three active offers. Eligible sellers receive three invites per quota period. A daily job restores quota when due.

If a referred seller is suspended or terminated, the referrer's quota is penalized and the next reset is frozen for 90 days.

## Seller catalogue and availability

### Canonical listing flow

A Talaro listing creates or configures:

- a published product with title, description, image, category, and attributes;
- a seller-scoped offer with an INR price or `price on request`;
- a default variant without stock-location inventory management;
- the framework compatibility configuration required for the offer;
- a green availability record.

This is Talaro's canonical catalog flow. It replaces the generic vendor product wizard for seller-created inventory.

| Endpoint | Function |
| --- | --- |
| `GET /vendor/listings` | Lists the current seller's Talaro listings. |
| `POST /vendor/listings` | Creates a manual listing. |
| `POST /vendor/listings/:id` | Updates a seller-owned listing. |
| `GET /vendor/listings/templates` | Returns allowed categories and attribute labels. |

### Supplier-link import

| Endpoint | Function |
| --- | --- |
| `POST /vendor/listings/import-url` | Extracts supplier data into a seller-owned draft. |
| `GET /vendor/listings/import-drafts` | Lists a seller's import drafts. |
| `POST /vendor/listings/import-drafts/:id` | Approves a reviewed draft and creates the listing. |
| `DELETE /vendor/listings/import-drafts/:id` | Discards a pending draft. |

Imports never publish scraped data immediately. The seller reviews and submits the draft. On approval, the system copies remote images to Talaro-controlled file storage before listing creation.

A `400` from `import-url` means the URL was missing, unsupported, inaccessible, unsafe, or could not be extracted. It is a handled import failure, not a missing route.

### Stock confirmation and seller holds

| Endpoint | Function |
| --- | --- |
| `GET /vendor/availability` | Lists every seller offer with state, confirmation time, and buyer reports. |
| `POST /vendor/availability` | Confirms an owned offer, resets it to green, and resolves open reports. |
| `GET /vendor/holds` | Lists the authenticated seller's holds, optionally by status. |
| `POST /vendor/holds/:id/confirm` | Confirms a requested hold. |
| `POST /vendor/holds/:id/reject` | Rejects a requested hold. |
| `POST /vendor/holds/:id/pickup` | Marks a confirmed hold as picked up. |

Seller ownership is checked for listing, availability, hold, and import-draft actions.

## Listing moderation

Listing moderation lets administrators correct public product information and hide or republish a listing without changing seller-owned price or availability data.

| Endpoint | Function |
| --- | --- |
| `GET /admin/listings` | Lists listings with optional text and status filtering. |
| `GET /admin/listings/:id` | Returns the listing, its offers, and moderation history. |
| `GET /admin/listings/templates` | Returns category and attribute templates. |
| `POST /admin/listings/:id/moderate` | Updates public title, description, image, category, attributes, and optional publish state. |

Hiding a listing requires a reason. Every moderation action saves the operator, action, reason, before/after values, and timestamp.

## Surface-by-surface audit

### Storefront

The storefront has two implementations running side by side.

#### Talaro-native routes

| Route | Purpose | Backend |
| --- | --- | --- |
| `/` | Marketplace home | public sellers and products |
| `/sellers` | Browse local shops | `GET /public/sellers` |
| `/s/:handle` | Seller storefront | `GET /public/sellers/:handle` |
| `/search` | Search public stock | `GET /public/products` |
| `/become-a-seller` | Seller application | `POST /public/seller-requests` |
| `/h/:token` | Buyer hold pass | public hold and cancellation endpoints |

#### Inherited or optional routes

The following remain from the generic Mercur storefront and use Store APIs rather than Talaro public APIs:

- category and collection pages;
- `/products/:handle` generic product-detail pages;
- customer registration, login, profile, password, and address pages;
- generic product variants, shipping, reviews, comparisons, and calculated-inventory UI.

Customer accounts and addresses are allowed by the connector-only middleware and can work technically. They are optional: holds do not require a customer account.

The generic product page is not the canonical Talaro listing experience. Talaro's public listings are seller-scoped, freshness-aware, and contact-led; generic products are shared catalog records with framework inventory concepts.

### Seller portal

| Portal route | Current state |
| --- | --- |
| `/products` | Inherited product list. Reachable but hidden from navigation. |
| `/catalog` | Talaro catalog list backed by `GET /vendor/listings`; this is the visible catalog navigation. |
| `/products/create` | Redirects to `/listings`. |
| `/listings` | Talaro manual listing and supplier-link import form. |
| `/availability` | Talaro stock-confirmation page. |
| `/holds` | Talaro seller hold inbox with confirm, reject, and pickup actions. |
| `/settings/contact` | Seller shop contact configuration. |
| Orders, payouts, customers, customer groups, price lists, promotions, campaigns, reviews, reservations | Hidden and redirected to products. |
| Location settings | Hidden and redirected to store settings. |

The portal does **not** yet have purpose-built screens for listing edit/archive management, saved import drafts, referral invites, quota status, or onboarding status.

The generic product/inventory interface expects stock locations. Talaro intentionally blocks `/vendor/stock-locations`, so inherited screens that load it return 404. This is the source of the stock-location errors.

### Admin portal

| Portal route | Current state |
| --- | --- |
| `/seller-applications` | Talaro application queue with proof review, approval, rejection, and secure invite-code copy. |
| `/listing-moderation` | Talaro listing search, edit, hide/publish, and moderation history workflow. |
| Other routes | Inherited Mercur admin functionality. It may be technically available but is not Talaro's tailored operator workflow. |

The seller-application queue is implemented against the existing backend. It still requires staging validation with real administrator authentication and seller proof URLs.

## Background processing

| Job or subscriber | Schedule or event | Responsibility |
| --- | --- | --- |
| Courtesy hold expiry | Every 15 minutes | Expires stale requested and confirmed holds. |
| Availability freshness | Hourly | Progresses availability freshness state. |
| Seller quota qualification | Daily at midnight | Re-evaluates referral-invite quota. |
| Catalog storage cleanup | Daily at 03:00 | Deletes old discarded drafts, clears raw import payloads, and removes safely unreferenced mirrored images. |
| Seller reputation penalty | Seller suspension or termination | Penalizes the referrer of a referred seller. |
| Storefront revalidation | Product/offer lifecycle events | Calls the storefront revalidation endpoint when configured. |

## Authentication and authorization

- Public discovery, seller applications, buyer reports, and holds do not require a customer login.
- Seller routes require an authenticated seller member and resolve seller context before accessing seller-owned data.
- Seller creation is invite-only and requires a valid, active, unexpired `x-invite-code`.
- Custom admin handlers run inside the protected Medusa/Mercur admin route namespace.
- Buyer customer accounts use standard Medusa customer authentication, but are not part of payment or hold creation.

## Product/UI alignment rules

| Surface | Keep and build around | Remove, hide, or redirect |
| --- | --- | --- |
| Storefront | discovery, listing search, seller storefronts, availability, WhatsApp contact, holds, seller applications | cart, checkout, orders, returns, delivery, payments, platform reviews, generic master-product shopping flow |
| Seller portal | catalog, add listing, import drafts, stock confirmation, holds, shop profile, invites | orders, payouts, CRM, promotions, campaigns, price lists, reservations, stock locations, shipping/inventory administration |
| Admin portal | seller applications, verification, listing moderation, operational health | generic commerce operations that imply platform-managed transactions |

## Current gaps to close

1. Add listing edit and archive controls to the Talaro catalog view using `POST /vendor/listings/:id`.
2. Add a seller import-draft history page.
3. Add a seller invite page that shows quota and issues referral invites.
4. Hide or redirect generic storefront product, category, collection, review, shipping, and comparison paths unless rebuilt around public seller listings.
5. Make import failures visible in the UI instead of relying on browser-console 400 output.
6. Ensure production file storage is persistent before relying on imported images across deploys or multiple API replicas.

## Validation evidence

At the time of this audit:

- admin TypeScript checks pass;
- seller portal TypeScript checks pass;
- storefront TypeScript checks pass;
- storefront connector-only checks pass, including seller-contact behaviour;
- API unit tests have 529 passing cases;
- four image-mirroring unit tests fail offline because their fixtures resolve `example.com` over DNS before exercising image logic.

Before production release, test the full seller application, invite, seller registration, listing, availability, hold, and moderation flows against a deployed database and authenticated sessions. Static and unit checks do not validate production environment variables, migrations, persistent storage, WhatsApp delivery, or dashboard authentication.
