# Talaro Delivery and Release Guide

This guide turns the current product audit into an executable implementation and release plan. It documents the connected backend flows, what automated checks prove, what needs deployment validation, and the exact UI that must exist.

## End-to-end backend map

| Flow | Entry API | Processing | Stored result | Next consumer |
| --- | --- | --- | --- | --- |
| Seller application | POST /public/seller-requests | validates Indian mobile number, proof URLs, and rate limit | pending seller request | admin review |
| Admin approval | POST /admin/seller-requests/:id/approve | approval workflow creates 14-day single-use invite | approved request plus active invite | seller registration |
| Seller registration | POST /vendor/sellers | validates invite, creates seller/member/referral records and application address | open verified seller where proofs are approved | seller portal and public discovery |
| Manual listing | POST /vendor/listings | validates form and creates quick listing | product, variant, seller offer, price metadata, availability | public seller and search APIs |
| Supplier import | POST /vendor/listings/import-url | fetches and extracts source data | seller-owned import draft and source record | draft approval |
| Draft approval | POST /vendor/listings/import-drafts/:id | mirrors image and creates quick listing | imported draft, image asset, product, offer, availability | public seller and search APIs |
| Availability confirmation | POST /vendor/availability | verifies ownership and resolves reports | green availability plus resolved reports | public search and storefront |
| Buyer report | POST /public/offers/:offer_id/report-unavailable | records report and changes freshness when applicable | report and yellow availability | seller stock confirmation |
| Courtesy hold | POST /public/holds | checks offer, buyer limits, and locking rules | tokenized requested hold | buyer pass and seller WhatsApp action |
| Hold response | seller action link or vendor endpoint | hold state transition workflow | confirmed, rejected, picked-up, cancelled, or expired hold | buyer pass and public catalog |
| Listing moderation | POST /admin/listings/:id/moderate | updates public product and offer metadata | moderation action audit record | public seller and search APIs |

## Data ownership

| Record | Primary owner | Access rule |
| --- | --- | --- |
| Seller application | Platform | Public creates it. Admin reviews it. |
| Invite | Platform or qualifying seller | Single-use and expiry enforced by workflow. |
| Seller | Seller and platform | Public reads only open sellers. |
| Product | Shared catalog | Seller flow creates it; admin controls public content. |
| Offer | Seller | Seller controls commercial listing data. |
| Availability | Seller with public reports | Seller confirms; buyer may report unavailable. |
| Hold | Buyer request on a seller offer | Buyer token, seller token, or authenticated seller context required. |
| Import draft | Seller | Seller-only create, list, approve, and discard. |
| Moderation action | Platform | Admin audit record. |

## What is verified

| Area | Evidence |
| --- | --- |
| Commerce boundary | Middleware and unit tests block checkout, payment, order, return, and disabled vendor modules. |
| Listing validation and public catalog shape | Listing, catalog, and marketplace unit tests pass. |
| Availability | Availability unit tests pass. |
| Hold safety | Hold workflow safety tests pass. |
| Moderation | Admin listing-moderation unit tests pass. |
| Storefront contact handling | Connector-only storefront tests pass. |
| Dashboard compilation | Admin and seller TypeScript checks pass. |
| Storefront compilation | Storefront TypeScript check passes. |

The API test suite has 529 passing cases. Four image-mirroring tests fail in an offline environment because their fixture resolves example.com through DNS. Make the fixture network-independent before release.

## What must be proven on staging

Static tests do not prove configuration, identity setup, production file storage, or scheduled execution. Run this sequence against a deployed staging environment:

1. Log in as a real admin.
2. Submit a seller application from the storefront.
3. Approve it in the admin application queue.
4. Register a seller with the issued invite.
5. Verify city, pincode, phone, WhatsApp, and seller status.
6. Create a manual listing.
7. Confirm it appears in seller catalog, public search, and seller storefront.
8. Report it unavailable as a buyer and confirm it as the seller.
9. Create a courtesy hold as a buyer.
10. Confirm, reject, and mark a hold picked up as the seller.
11. Verify expiry job transitions stale holds.
12. Import a supplier item and confirm the copied image survives restart and redeploy.
13. Confirm public cache refresh after a listing or moderation update.

## Deployment requirements

| Requirement | Why it matters |
| --- | --- |
| DATABASE_URL | Persists Medusa, Mercur, and custom Talaro records. |
| REDIS_URL | Required runtime service connection. |
| JWT_SECRET and COOKIE_SECRET | Secure dashboard and authentication sessions. |
| Explicit CORS origins | Prevents storefront, admin, seller portal, and auth origin mismatch. |
| Public backend/storefront URLs | Needed for API calls, hold pass links, and WhatsApp action links. |
| FILE_BACKEND_URL | Must resolve uploaded and imported images publicly. |
| Revalidation URL and secret | Optional but required for immediate catalog cache refresh. |
| Durable object storage or shared persistent volume | Required for imported images to survive restart, deploy, and scaling. |

Persistent storage is a release blocker for supplier imports. The local file provider alone cannot guarantee that files survive a Railway deployment or work from multiple API replicas.

## Required UI

### Buyer storefront

| Navigation | Route | API | Must provide |
| --- | --- | --- | --- |
| Explore shops | /sellers | GET /public/sellers | shop cards, city/pincode filters, contact and verification details |
| Find stock | /search | GET /public/products | listing search, seller/location filters, availability, seller link, hold action |
| Seller storefront | /s/:handle | GET /public/sellers/:handle | listings, freshness, WhatsApp/phone contact, hold action |
| Hold pass | /h/:token | public hold APIs | current state, expiry, cancellation, seller contact |
| List your shop | /become-a-seller | POST /public/seller-requests | application and invite-flow explanation |

Do not expose cart, checkout, orders, returns, payment, shipping, transaction reviews, or generic master-product shopping as active buyer journeys.

### Seller portal

| Navigation | Route | API | Must provide |
| --- | --- | --- | --- |
| Catalog | /listings | GET /vendor/listings | listing table, public state, availability, edit, add |
| Add product | /listings/new | POST /vendor/listings | manual listing form |
| Import drafts | /listings/imports | GET /vendor/listings/import-drafts | review, edit, approve, discard |
| Stock confirmation | /availability | GET/POST /vendor/availability | confirmation and buyer reports |
| Holds | /holds | GET /vendor/holds and action endpoints | confirm, reject, pickup |
| Shop details | /settings/contact | seller profile API | phone and WhatsApp details |
| Invite a seller | /invites | POST /vendor/invites | quota visibility and invite issuance |

The inherited Products page must not remain the main seller catalog surface. It asks for stock locations and inventory infrastructure that Talaro intentionally blocks.

### Admin portal

| Navigation | Route | API | Must provide |
| --- | --- | --- | --- |
| Seller applications | /seller-applications | seller-request admin APIs | review proof, filter, approve, reject, copy invite |
| Listing moderation | /listing-moderation | listing moderation APIs | correct public fields, publish/hide, reason, history |
| Seller oversight | later if needed | seller/admin APIs | seller state and operational investigation |
| System health | later if needed | health/job diagnostics | readiness information without commerce controls |

## Delivery order

### Phase 0: backend readiness

1. Configure durable file storage.
2. Confirm production admin bootstrap and dashboard login.
3. Run database migrations on staging.
4. Make image-import tests deterministic.
5. Add authenticated integration tests with isolated data.
6. Run the staging sequence in this document.

### Phase 1: complete existing seller and admin capabilities

1. Build admin seller-application review.
2. Build seller catalog list and edit.
3. Build seller holds inbox.
4. Build seller import-draft history.
5. Build seller referral-invite page.
6. Hide or replace inherited product and inventory controls.

### Phase 2: simplify the buyer experience

1. Make seller discovery and public listings the only catalog journey.
2. Redirect or rebuild generic category, collection, and product paths.
3. Remove stale review, comparison, shipping, and transaction language.
4. Display API errors in-page, including supplier-import failures.
5. Verify visual consistency across storefront, seller portal, and admin.

## Release checklist

### Backend

- [ ] Migrations are complete.
- [ ] Production admin can log in.
- [ ] Seller portal login works.
- [ ] Seller application approval creates a usable invite.
- [ ] Invite registration creates an open seller with correct address/contact details.
- [ ] Manual listing appears in public search and seller storefront.
- [ ] Availability confirmation and buyer reports update state correctly.
- [ ] Hold request, cancellation, seller response, pickup, and expiry work.
- [ ] Imported image survives restart and redeploy.
- [ ] Cache refresh is configured or cache lifetime is accepted.

### UI

- [ ] Admin application queue is present.
- [ ] Seller catalog list and edit is present.
- [ ] Seller holds inbox is present.
- [ ] Seller import history is present.
- [ ] Seller invite/quota screen is present.
- [ ] No visible navigation calls a deliberately disabled API route.
- [ ] No buyer page suggests checkout, delivery, returns, or platform orders.
- [ ] API failures are visible in the relevant page.
- [ ] All three panels share the approved Talaro visual system.

