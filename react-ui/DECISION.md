# Decision record — how the portal ended up on React + a Worker

Short version: the portal is a single React 19 application with a plain
TypeScript Worker for the site gate and `/api/*`, deployed as one Cloudflare
Pages project. The decisions that shaped it were **no component kit**, **the
API rewritten next to the client instead of kept in a separate server
framework**, and **portal access via free/open-source Better Auth on D1**.

## 1. No component kit

A component kit (shadcn/ui, Kumo, MUI) was evaluated by measurement, not taste.
The finding that decided it: everything visually distinctive in this portal —
the stats strip, refiner row, category/year chips, export buttons, record
drawer, blueprint empty states, mobile cards — had to be hand-built anyway,
because a kit's defaults do not survive the brand-contrast rules. What was left
of the kit's value was table structure and input chrome: a hundred lines of
primitives.

| Build | JS (initial) | CSS |
|---|---|---|
| With the kit (5 primitives imported) | ~159 KB gz | 26.1 KB gz |
| Same UI, kit removed (native markup + tokens) | ~159 KB gz | **5.5 KB gz** |
| Kit's own prebuilt stylesheet, alone | — | 23.7 KB gz |

So the kit cost ~20.6 KB gz of CSS — about 2.3× the entire CSS budget — for
components that never mount. The primitives that encode behaviour rather than
styling stayed: `@radix-ui/react-dialog` (drawer focus trap, Escape, scroll
lock, focus return) and later `@radix-ui/react-popover` (filters collision
positioning, focus return). Everything visual is a small in-repo
`src/components/ui/` layer — Card, Badge, Pill, Button, Segmented, Popover,
Dialog and a local Tooltip — styled with `--t-*` tokens, not a kit stylesheet.

**Consequence, still true today:** `src/app.css` defines the `--t-*` tokens and
the micro-component classes; the CSS budget is 10 KB gz and the build sits at
~9.1 KB, with the client JS at ~388 / 390 KB gz.

## 2. The API lives beside the client, not in a framework

The backend was originally a server-rendered app in its own directory. Keeping
a whole server framework for `/api/*` while the UI is a static React bundle
would have meant two build systems, two dev servers and two configs for one
deployment — and the framework's only remaining job was routing. So the API was
rewritten as plain TypeScript under `worker/`:

| Concern | Where it lives now |
|---|---|
| Entry point | `worker/index.ts` — `export default { fetch }` |
| Site gate (portal session, public files, shell serving) | `worker/site.ts` |
| Routing (method + path, `/api/dispatch/<name>`, 404/405) | `worker/router.ts` |
| Bindings and secrets | `worker/env.ts` — `envVal()`, `dispatchBucket()`, fail-closed |
| Cookies, client IP, JSON responses | `worker/http.ts` |
| Portal auth | `worker/lib/siteAuth.ts` (Better Auth + D1 + email allowlist) |
| Handlers | `worker/routes/*.ts`, one per endpoint |
| Server-only helpers | `worker/lib/*.ts` (auth, rate limits, edge cache, records, contacts) |

Two properties fall out of that shape and are the reason it is worth the
rewrite:

- **The client bundle cannot reach server code.** `src/` never imports
  `worker/`; there is no compiler-level "server-only" annotation to trust, just
  a module graph that ends before the credentials.
- **Tests exercise the shipping code.** `.ts` imports with explicit extensions
  mean `node --test 'worker/**/*.test.ts'` runs the same files Rolldown bundles,
  with no framework shim, no build step and no mock of the framework's request
  object (it is a real `Request`).

Bundling is one Rolldown call (`scripts/build-worker.mjs`) producing
`dist/_worker.js` (code-split inlined into one file), plus a generated
`_routes.json` that includes `/*` and excludes static assets. Cloudflare Pages
advanced mode then treats the shell, the gate and the API as one deployment
with no adapter in between.

## 3. Security posture, unchanged by the rewrite

- **Portal access is allowlisted and server-enforced.** Better Auth (MIT) stores
  sessions/accounts in D1 (`AUTH_DB`); `AUTH_ALLOWED_EMAILS` is checked on
  account creation/linking and on every session lookup. Protected pages 302 to
  `/login?next=…`, protected APIs return 401 JSON. Public notice/dispatch pages
  and shared council files remain reachable without a session.
- **The browser holds no database key.** Every read goes through a Worker route
  that queries Supabase with the service key server-side. There is no client
  fallback path to preserve.
- **Admin data is server-side only.** The internal link list (including the two
  credential-bearing URLs) is assembled per request from Worker env in
  `worker/lib/adminLinks.ts` and served only with a valid session cookie. It is
  never a bundled constant, never cached (`no-store`), and fails closed when the
  secret is unset.
- **Session cookie:** HMAC-SHA256 signed, 8h TTL, `HttpOnly`, `SameSite=Strict`,
  `Secure` on HTTPS. Login compares in constant time and delays every attempt
  250 ms.
- **Two-tier rate limiting:** a per-isolate window (no I/O) plus a shared
  Postgres fixed-window counter. Credential paths consult the shared counter on
  every attempt; read paths only after a local budget is spent, so ordinary
  search performs no SQL. `rateLimitedStrict` (health, dispatch, files) enforces
  an explicit budget on every call, because a per-isolate window is useless
  against a sequential scraper.
- **Headers** are split by necessity, not preference: `public/_headers` for the
  static shell and assets, and `SECURITY_HEADERS` in `worker/http.ts` for every
  API response, because Pages does not apply `_headers` to advanced-mode Worker
  responses. Both carry the strict same-origin CSP, HSTS, `nosniff`, DENY
  framing, COOP/CORP and a restrictive `Permissions-Policy`.
  No nonce is needed because the only script is a same-origin external file.

## 4. Test strategy

| Layer | Runner | Count | What it pins |
|---|---|---|---|
| Client units | Vitest | 49 | URL codec, API status mapping, auth API/redirect safety, CSV hardening, dates, dispatch names, category filter routing |
| Worker units | `node:test` | 106 | site gate + Better Auth/D1 flow on SQLite shim, allowlist revocation, public file exceptions, admin session signing + fail-closed auth, rate limits, record contract, photo-token signing |
| E2E | Playwright (desktop + Pixel 5) | on demand | search/URL roundtrip, drawer, notices, dispatch, gate/login, admin unlock, axe a11y light+dark |
| Gate contract | Playwright vs the deployed origin | in CI | public pages/notice files open, protected pages redirect, protected APIs 401/403 without a session |

The e2e suite is deliberately not a merge gate: it makes real searches against
a shared free-tier backend. The gate contract is the CI e2e job because it
asserts the property that matters most — no anonymous session reaches admin
data.

## Decision log

- **2026-12-15 — React portal built to parity**, verified against the live API
  through the Vite proxy; no production change.
- **2026-12-15 — modernisation pass:** Radix dialog for the drawer, route-level
  code splitting, pre-paint theme moved to `public/mode-init.js` so the CSP
  needs no `'unsafe-inline'` for scripts.
- **2026-12-15 — production cutover:** the React build became the UI at
  `tgpc.pages.dev` in the existing Pages project, with the API still served by
  the old server code (overlay build, `_routes.json` narrowed to `/api/*`).
- **2026-12-16 — the API became a Worker:** `worker/` (env, router, routes,
  libs, tests) replaced the server framework entirely; the framework was
  removed from the repo. Build root moved to `react-ui/`, output to `dist/`,
  and the overlay script was replaced by `scripts/build-worker.mjs`. Client
  bundle at 354 KB gz total / 124 KB largest chunk / 6.6 KB CSS, worker bundle
  ~56 KB uncompressed.
- **2026-12-18 — UI primitives and non-scrolling shell:** added
  `src/components/ui/` (Card, Badge, Pill, Button, Segmented, Radix Popover,
  Radix Dialog wrappers, token Tooltip) wired into HeaderStats, Refiners,
  Admin and RecordDrawer; app shell now keeps the page fixed and scrolls only
  the results/notice/dispatch/admin panes. Radix Tooltip was swapped for the
  local tooltip after measuring +7.8 KB gz; client at 387.7 / 390 KB gz,
  largest chunk 124.1 KB, CSS 9.1 / 10 KB.
- **2026-12-31 — free/open-source portal gate:** added Better Auth 1.7.32
  (MIT) on Cloudflare D1 (`tgpc-auth`, `AUTH_DB`, migration `0001_auth.sql`),
  email/password + optional Google OAuth, fail-closed `AUTH_ALLOWED_EMAILS`,
  Worker gate in `worker/site.ts`, `/login` page and sign-out affordance.
  Public surface narrowed to `/login`, `/notice`, `/api/notice`,
  `/api/notice-file/*`, direct `/api/dispatch/<file>` links, `/api/auth/*`
  and static assets; everything else requires a portal session (admin secret
  remains a second layer). `_routes.json` widened to `/*` with static-asset
  exclusions. Later that day the public dispatch archive (`/dispatch`,
  `/api/dispatch`) and header stats (`/api/stats`) were made public, keeping
  registry search/record and admin gated; public pages hide Search navigation
  and category links until sign-in.

## What would change this

- **A genuinely complex surface** (virtualised grid with grouping, command
  palette, rich text) would justify a component kit again — but budget it at the
  measurement, not at the promise.
- **Server rendering for SEO** would need a different hosting shape (the app is
  a search tool with no public profile URLs by design, so there is nothing to
  index). Adding it would be a new decision, not a revert.
