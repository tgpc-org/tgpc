# Cutover readiness — React build → production

**Status: NOT deployed. `ui/` (SvelteKit) remains the live app at
`tgpc.pages.dev`.** This document is the complete, checked list of what a
cutover would involve when — and only when — it is explicitly requested.
Nothing here is executed by building this directory.

The React build reads the same public API the live app exposes
(`/api/search`, `/api/record`, `/api/refine`, `/api/stats`, `/api/health`,
`/api/notice`, `/api/photo`, `/api/notice-file`, `/api/admin`, `/api/usage`,
`/api/dispatch/<file>.pdf`). It holds no secrets and needs no client-side env
vars: every call is same-origin relative `/api/...`.

## What is already done

| Piece | State |
|---|---|
| Feature parity (registry, notices, dispatch, admin gate/usage/contacts) | ✅ built against the live API |
| Routing: real paths + query-param state (`/?q=&cat=&sort=`) | ✅ |
| Unit tests (27), e2e (47, desktop+mobile), axe a11y (WCAG 2.1 AA, light+dark) | ✅ |
| Brand-colour gate, bundle budget, ESLint, typecheck | ✅ in `make check` + CI |
| jsPDF lazy-loaded on first export | ✅ (bundle budget proves it) |

## Remaining seams (must be closed before cutover)

### 1. Dispatch listing — server-side source needed

Today `/api/dispatch` returns **403** to the public by design; the live page
gets its listing from `ui/src/routes/dispatch/+page.server.ts` (server-side R2
listing). The React dev server bridges this with an HTML-scraping shim
(`src/lib/dispatchListingHtml.ts`, dev-only, never bundled).

At cutover the React app needs a listing source with the same posture. Options,
in order of preference:

- **SSR/pre-render the listing** into the dispatch page from the Worker
  (closest to today's design; no new public endpoint).
- **A gated listing endpoint** (e.g. `/api/dispatch` behind the same
  rate-limit the download route uses). This widens the public surface —
  requires an explicit security decision, not a silent default.

Do not ship the HTML-scraping shim to production.

### 2. Admin internal-link reference — server payload needed

`Admin.tsx`'s Links tab deliberately shows an explanatory notice instead of a
list. The link groups map a government system's endpoints, so in the live app
they are served only in the authenticated server payload
(`ui/src/routes/admin/+page.server.ts` → `adminLinkGroups()`) and must never
enter a client bundle.

At cutover the React build needs the identical delivery: server payload from
the authenticated session (SSR load or a session-gated endpoint). The two
credential-bearing URLs come from Cloudflare Pages env vars
(`ADMIN_LINK_PHARMACIST_URL`, `ADMIN_LINK_EMAIL_VERIFY_URL`) exactly as today.

### 3. SPA fallback (Cloudflare Pages)

History routing needs unknown paths to serve `index.html`:

```
# react-ui/public/_redirects  (create at cutover)
/*  /index.html  200
```

Plus direct navigation to `/notice`, `/dispatch`, `/admin` must return the
app shell (200), and `/` with query strings must not redirect.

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
| `_redirects` | SPA fallback (seam 3) |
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
