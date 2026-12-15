# Cutover readiness — React build → production

**Status: NOT deployed. `ui/` (SvelteKit) remains the live app at
`tgpc.pages.dev`.** This document is the complete, checked list of what a
cutover would involve when — and only when — it is explicitly requested.
Nothing here is executed by building this directory.

The React build reads the same public API the live app exposes
(`/api/search`, `/api/record`, `/api/refine`, `/api/stats`, `/api/health`,
`/api/notice`, `/api/photo`, `/api/notice-file`, `/api/admin`, `/api/usage`,
`/api/dispatch`, `/api/dispatch/<file>.pdf`). It holds no secrets and needs
no client-side env vars: every call is same-origin relative `/api/...`.

## What is already done

| Piece | State |
|---|---|
| Feature parity (registry, notices, dispatch, admin gate/usage/contacts) | ✅ built against the live API |
| Routing: real paths + query-param state (`/?q=&cat=&sort=`) | ✅ |
| Unit tests (27), e2e (47, desktop+mobile), axe a11y (WCAG 2.1 AA, light+dark) | ✅ |
| Brand-colour gate, bundle budget, ESLint, typecheck | ✅ in `make check` + CI |
| jsPDF lazy-loaded on first export | ✅ (bundle budget proves it) |

## Remaining seams (must be closed before cutover)

Seams 1–2 are deployed (PRs #65–#66) and production-checked; seam 3's
SPA-fallback artifact is prepared in this build; seam 4 is dev-only.

### 1. Dispatch listing — deployed (PRs #65–#66)

**Deployed and production-verified.** `GET /api/dispatch` in `../ui` returns
the listing as JSON (`[{ name, size? }, …]`, bare array — the shape the React
client consumes). Security posture, deliberately:

- The listing was already public (server-rendered page) and the PDFs
  themselves download unauthenticated, so JSON adds no new exposure.
- It shares the download route's per-IP rate-limit budget (`dispatch:`,
  60/min strict) and the page's edge cache (`/__edge/dispatch-list`, 300s),
  and listing logic lives in one tested helper
  (`ui/src/lib/server/dispatchListing.ts`) used by both page and endpoint.
- Failures degrade to `[]`, mirroring the page's empty-list fallback.
- The hooks gate (`ui/src/lib/server/gate.ts`) classifies bare
  `/api/dispatch` as open (the strict rate limit lives in the handler);
  `/api/admin/links` remains `api-deny` gated like its siblings.

Production verification after deploy confirmed `/api/dispatch` returns 200
JSON, the first listed file downloads successfully, and the existing SSR
dispatch page remains available. The temporary dev HTML-scraping shim has
been removed; Vite's proxy now forwards `/api/dispatch` directly upstream.

### 2. Admin internal-link reference — deployed (PR #65)

**Deployed.** `GET /api/admin/links` in `../ui` returns
`{ groups: LinkGroup[] }` behind the admin session cookie (cookie-only,
fail-closed 403 — no header-secret path, unlike `/api/usage`). An
unauthenticated production request correctly returns 403; the authenticated
200 path is covered by handler tests. Groups are
assembled server-side per request by `adminLinkGroups()`; the two
credential-bearing URLs still come only from Cloudflare Pages env vars.
The React Links tab fetches it when opened and additionally sanitizes the
payload client-side to absolute http(s) URLs before rendering. If the
endpoint is unavailable, the tab shows its explanatory fallback notice.

### 3. SPA fallback (Cloudflare Pages) — artifact prepared

History routing needs unknown paths to serve `index.html`. The one-line
artifact is now shipped with the React build:

```
# react-ui/public/_redirects  (copies to dist/_redirects on build)
/*  /index.html  200
```

It has no effect until the React build is actually deployed. At cutover,
verify direct navigation to `/notice`, `/dispatch`, and `/admin` returns
the app shell (200), and that `/` with query strings does not redirect.

### 4. Session cookie on localhost (dev only, not production)

In development the admin login POST goes through the Vite proxy to
production, which sets a `Secure; SameSite=strict` cookie. Some browsers
refuse a Secure cookie delivered over plain http on `localhost`, so the
session may not stick in dev. The Admin page probes `/api/usage` after login
and tells the user if the cookie was not retained. On the real origin
(HTTPS) this does not arise. No production action needed; noted so nobody
"treats" it in the client.

## Deploy config (when requested)

Cloudflare Pages project for this build:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Build output | `dist` |
| Root directory | `react-ui` |
| Node version | from `react-ui/.node-version` (24.22.1) |
| Env vars | none for the client build |
| `_redirects` | **already shipped** in `public/_redirects` — SPA fallback (copies to `dist/_redirects` on build; seam 3) |
| `_headers` | **already shipped** in `public/_headers` — strict same-origin CSP, HSTS, `nosniff`, frame denial (copies to `dist/_headers` on build) |

API paths are same-origin, so the Pages project must either (a) serve the API
from the same Worker/deployment (the natural cutover: keep the SvelteKit
server routes as the API backend, replace only the frontend), or (b) proxy
`/api/*` to the existing deployment. Option (a) is the intended shape:
**the backend does not change; only the frontend is swapped.**

## Rollback

`ui/` is untouched by this work and remains fully deployable. Rollback is
"point the Pages build back at `ui/`" (or revert the custom-domain assignment)
— no data migration, no API change, no env change. The React and SvelteKit
builds are interchangeable because they share the API contract in
`src/lib/api.ts` / `ui/src/lib/api.ts`.

## Verification checklist (run before declaring cutover done)

- [ ] `/?q=<name>` deep link returns results; category/sort in URL restore on reload
- [ ] Back/forward across registry ↔ notices restores scroll + filters
- [ ] Drawer photo loads (`/api/photo/<reg>?sig=…`), Print prints the profile only
- [ ] CSV/PDF export downloads; PDF chunk loads on demand only
- [ ] Notices PDF links open; dispatch PDFs download (listing from seam 1)
- [ ] Admin: wrong key rejected; correct key → Usage + Contacts work; Links tab shows the server-provided list (seam 2)
- [ ] Mobile (360px): cards, chips scroll, drawer is a sheet, no horizontal overflow
- [ ] Dark mode toggle persists; axe clean in both modes
- [ ] `make check` green (includes react-ui gates)
- [ ] Production origin: `/api/*` all same-origin 200s, no mixed content
