# Local Setup — Talaro

## Prerequisites (hard requirements)
- Node.js **22+** (Node 20 fails at `bun create mercur-app` because execa@10 uses `Set.prototype.union()`)
- Bun **1.4.5** (or compatible 1.3+)
- PostgreSQL **14+** (verified on 17.12 via Homebrew)

Pin Node so future contributors and CI do not regress:
- Create `.nvmrc` containing: `22`
- Add to root `package.json`: `"engines": { "node": ">=22.0.0" }`
- Add a README line: "Requires Node 22+ (Node 20 fails at `bun create mercur-app`)."

## Install & run
```bash
bun install
bun run dev                    # API: http://localhost:9000
```

## Verify
```bash
curl -i http://localhost:9000/health       # expect HTTP/1.1 200 OK / OK
curl -I http://localhost:9000/dashboard    # expect 200 or redirect — NOT 403 with "Server: AirTunes"
curl -I http://localhost:7002              # admin Vite dev server (should NOT show AirTunes)
```

## Admin & Vendor access
- Admin invite: `http://localhost:9000/dashboard/invite` (set password for `admin@talaro.local`)
- Vendor panel: `http://localhost:9000/seller` (demo: `seller@talaro.local` / `supersecret`)
- Auth endpoints: `/auth/seller/emailpass`, `/auth/member/emailpass`

## macOS port conflict — AirPlay Receiver on 7000 (and 5000)
macOS ControlCenter (AirPlay Receiver) binds TCP 7000 and 5000 by default. Medusa proxies `/dashboard` to the admin Vite dev server, so if Vite runs on 7000 the proxy hits AirTunes and returns:

```text
HTTP/1.1 403 Forbidden
Server: AirTunes/950.7.1
```

Confirm with:
```bash
lsof -i :7000
curl -I "http://[::1]:7000"
```

Fix (already applied):
- `apps/admin/package.json` → `"dev": "vite --port 7002"`
- `medusa-config.ts` → `viteDevServerPort: 7002`, `viteDevServerHost: '127.0.0.1'`
- `packages/api/.env` → `ADMIN_CORS` and `AUTH_CORS` include `http://localhost:7002`

Do NOT disable AirPlay system-wide. Move the dev server instead. Watch port 5000 for the same class of collision.

## Notes
- Any doc or script referencing port 7000 for the admin panel is stale. Use 7002.
- If `bun install` stalls on an idle registry socket, restart it — tarballs are cached.
- Sellers get one auto-seeded shipping profile on creation. The /vendor/shipping-profiles route stays disabled; offers reference the profile by ID internally. Do not re-enable the route.
- New sellers are auto-linked to the store's default region (INR preferred). If no INR region exists, offers will fail with a region-prices error — the store owner must create an INR region first.
- POST /vendor/offers requires variant_id (not product_id) and at least 1 price and 1 inventory item.
- seller_invite.role currently unused by the gate middleware. Reserved for Prompt 9 (seller-generated invites). Do not rely on it for access control until Prompt 9 lands.
- seller_invite.request_id is NULL for legacy invites, triggering an expected console.warn during consumption until legacy invites naturally expire (14 days).
- In-memory invite mutex is process-local; swap consumeInviteStep to atomic UPDATE ... WHERE use_count < max_uses RETURNING * upon multi-instance horizontal deployment.

## Quality gates

Use Node 22+ and Bun 1.4.5, then `bun install --frozen-lockfile` from the
repository root. These checks do not require a running API or database:

```bash
bun run lint
bun run check-types
bun run --cwd packages/api test:unit
bun run --cwd apps/storefront build
```

`check-types` executes all four packages: the admin/vendor app and Vite configs,
the API sources/tests, and the storefront. The storefront first runs `next typegen`
so route helpers exist on a fresh checkout. Its client uses the checked-in
`packages/api/.mercur/routes.d.ts`; regenerate that contract with
`bun run --cwd packages/api codegen` after changing API routes. Turbo runs checks
without cache and includes the API contract and sources as inputs because frontend
checks follow their type imports. Next production builds enforce TypeScript errors.

The storefront uses ESLint 9 flat configuration with Next Core Web Vitals rules.
React Compiler's `set-state-in-effect` migration diagnostic is a warning; Rules of
Hooks and other correctness errors remain blocking. Existing image/dependency and
effect warnings remain visible (20 at the time this gate was introduced).

The backend unit suite calls real route handlers and the quota qualification helper
with mocked container services. It covers catalog filtering/hold badges, seller
request validation and throttling, hold limits/ownership/transitions, referral
qualification boundaries, invite issuance, and link-failure compensation. It needs
no PostgreSQL, Redis, seed data, network, or credentials. It does **not** validate
SQL transactions, concurrent requests, HTTP middleware authentication, or actual
workflow-engine compensation. Jest uses the filesystem crawler, not Watchman.

For database-backed HTTP tests, run a disposable PostgreSQL 14+ instance on port
5432 with a role allowed to create/drop databases. Never point these tests at
production. The Medusa runner creates and cleans up its test database and applies
migrations; manual seeding is not required for the health test:

```bash
# Example isolated dependency (requires Docker):
docker run --name talaro-test-postgres --rm -d -p 5432:5432 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres postgres:17
DB_HOST=127.0.0.1 DB_PORT=5432 DB_USERNAME=postgres DB_PASSWORD=postgres \
  bun run --cwd packages/api test:integration:http
# Stop only the disposable container created above:
docker stop talaro-test-postgres
```

Verification on 2026-12-01:

- `bun run lint`: passed, 3 tasks, 0 errors and 20 storefront warnings.
- `bun run check-types`: passed, all 4 tasks executed.
- `bun run --cwd packages/api test:unit`: passed, 27 tests, 1 suite; exits without forceExit.
- `bun run --cwd apps/storefront build`: passed, including TypeScript and 66 static pages.
- `git diff --check`: passed.
- `pg_isready`: `/tmp:5432 - no response`; database-backed tests were not run.

The verification machine ran out of disk space during the frozen install, so checks
reused the main checkout's matching dependencies through local, ignored symlinks.
Node 22.14.0 was selected through PATH for type checking/build. Tests needed access
to the existing SWC native cache outside the sandbox. The build warned about 27
standalone traced files outside the tracing root due to those symlinks: this validates
compilation/types, not the portability of that local standalone output. A normal
fresh install and deployment artifact smoke test should run on a machine with free
disk space.


## Pre-pilot device testing

Not yet tested on a real Android device. Complete these checks in the week before
father's shop goes live; browser emulation does not replace a physical device.

- [ ] On Android Chrome and an older Android WebView, confirm the sticky bar's
  backdrop blur renders correctly. A solid fallback is acceptable; broken blur is not.
- [ ] Check the seller name **शर्मा किराना स्टोर** and confirm the downloaded
  Noto Sans Devanagari font is used, rather than a system fallback.
- [ ] Focus search with the on-screen keyboard open. Confirm the sticky bar does
  not cover the keyboard, input, suggestions, or the focused control.
- [ ] Tap WhatsApp, Call, and Hold with a thumb and confirm all 44px targets work.
- [ ] Test light/dark system settings, a saved manual theme, reload persistence,
  reduced transparency, and reduced motion.
- [ ] Verify Hold stays unavailable on a 404 or network failure and explains why;
  a 200 from the API enables available offers. Complete one hold on disposable
  test data and verify the existing confirmation flow.

The sticky bar opens WhatsApp directly. Contact-click tracking is intentionally
deferred; no tracking stub is installed. `GET /public/holds` is a read-only
capability response alongside the existing hold-creation POST handler.
