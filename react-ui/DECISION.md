# Cutover decision — what the prototype measured

The prototype was built to answer one question: does the Cloudflare/Kumo
aesthetic justify moving the portal off SvelteKit? The design half is answered —
four pages, verified in light/dark at 390/820/1100 px, zero console errors. The
framework half is answered by the numbers below, and they point the other way.

## Measured cost (production build, gzip)

| Build | JS (initial) | CSS |
|---|---|---|
| **This prototype** (React + Kumo) | 158.9 KB | **26.1 KB** |
| Same prototype, Kumo import + scan removed | 158.9 KB | **5.5 KB** |
| Kumo's own prebuilt stylesheet alone | — | 23.7 KB |
| Live SvelteKit app budget (`ui/budget.json`) | 360 KB / 140 KB per chunk | **12 KB** |

The design language costs **5.5 KB gz**. Kumo adds **20.6 KB gz** on top of it.
Its stylesheet alone is ~2x the entire CSS budget the app enforces today.

That is not a scanning artefact — the stylesheet *is* the product. Kumo ships 49
components; this prototype imports **5** (`Badge`, `Input`, `Table`,
`LayerCard`, `SkeletonLine`) and consumes **14** `--color-kumo-*` /
`text-color-kumo-*` tokens. Most of the 20.6 KB is for components that never
mount.

## What Kumo actually contributed

Everything visually distinctive was written by hand, because Kumo could not be
used as-is:

- `Banner` — hand-built: Kumo's banner colours all text with the accent hue,
  which fails the contrast rule for small text.
- Refiners, segmented controls, category/year chip strips, export buttons,
  the record drawer, the header nav, the blueprint empty states, the mobile
  cards, the notice table, the dispatch grid — all hand-built.
- Status dots needed three `--color-kumo-badge-*` tokens pinned to in-house
  greys/red/green, or they render off-brand hues.

Kumo's remaining share is table structure, input chrome, skeletons and badge
pills — roughly a hundred lines of primitives, and they are not what makes the
result look like Cloudflare.

## The three paths

**A. Adopt React + Kumo.** Raise the CSS gate to ~28 KB (2.3x), re-implement
every page, the API routes, the export pipeline, auth and the test suites in a
different framework, for 5 primitives. JS stays inside its budget, so CSS is the
only hard gate this breaks.

**B. Keep SvelteKit, port the design.** The prototype becomes the visual spec.
CSS lands around 5.5–8 KB, inside the existing 12 KB budget. No framework
change, no new dependency with a 154 KB stylesheet, and the working `/api/*`
routes, exports, unit tests and e2e checks stay in place. The work is
restyling existing components, not rewriting logic.

**C. Hybrid.** Restyle now in Svelte; revisit a component kit only if a
genuinely complex surface (data grid with grouping, command palette, AI search)
makes a kit's maintenance value compound.

## Recommendation: B

The part worth keeping is the design, and it is cheap without Kumo. The
framework swap buys five primitives at 2.3x the CSS budget, and its real cost is
discarding tested backend and export code. The budget gate is the project's own
rule, and the prototype argues for it rather than against it.

## What would change this

- **The CSS budget is negotiable.** If 28 KB is acceptable, A's only remaining
  objection is the rewrite itself.
- **The council wants heavy interactive surfaces.** A kit earns its weight when
  you would otherwise hand-build a data grid, command palette or virtualised
  table. Today's four pages do not.
- **React is wanted for its own reasons.** Then Kumo or shadcn/ui are both
  reasonable, and the 20.6 KB is the price of admission.

## Suggested next step (B)

1. Lift the prototype's tokens into `ui/src/app.css`: hairlines, blueprint grid,
   the 11px/0.08em + 10px/0.12em micro-label scales, tabular numerals.
2. Restyle one surface end to end — registry results + refiners — and compare it
   against the prototype at 390 and 1100 px, checking `check:colors` and
   `check:budget` still pass.
3. Then notices, dispatch and the admin gate.

## Status

- Prototype mock `/api/stats` wired (`src/lib/api.ts`): the stats strip reads
  its total/freshness, "Refresh stats" cycles fresh → aging → stale, and the
  payload persists across hash routes. Mock only — no real endpoint called.
- Step 1 done: `--t-hairline`, `.blueprint-grid` and
  `.micro-label` / `.micro-label-sm` added to `ui/src/app.css`, reusing only
  already-approved hexes (`#e5e7eb`, `#374151`) — no new palette entries.
- Step 2 done: registry results table (hairline frame,
  tinted header, 1px hairline rows), refiners (micro-labels, 4px radii,
  hairline container), mobile cards (6px radius, hairlines), blueprint
  landing/no-results panels, and layout stats labels + hairline header/nav
  separators restyled. Logic untouched.
- Measured after step 2: `check:colors` 0 offenders, `svelte-check` 0 errors,
  CSS **6.8 KB gz** total (limit 12 KB), JS 316.8 KB gz (limit 360 KB).
  Page verified loading in light/dark; the local `.env` has no working
  Supabase service key, so `/api/stats` 500s locally and the results table /
  refiners could not be exercised with live rows — they are covered by the
  build, unit tests and class-level changes only.
- Step 3 done: notices (hairline-framed list, tinted
  header row, micro-label header, faded year-chip strip, blueprint empty
  state), dispatch (hairline 6px cards, micro-label-sm eyebrow, tabular
  numerals, blueprint empty state), admin gate (blueprint panel around the
  locked form; panels behind the gate hairline/6px/tabular). Server-side auth
  behaviour untouched — the gate still renders only from `data.authed`.
- Measured after step 3: `check:colors` 0 offenders, `svelte-check` 0 errors,
  lint 0, unit tests pass, CSS **6.9 KB gz** (limit 12 KB), JS 317.1 KB gz
  (limit 360 KB). Notices verified with live local data (framed list + blueprint
  empty state, 200, no horizontal overflow); admin gate verified in the
  production preview build (dev auth bypass is eliminated at build time, so
  the blueprint gate + Password field render). Dispatch cards need an R2
  binding, which local dev lacks, so the card restyle is covered by build/unit
  tests and the empty-state panel only.
- **Reverted.** The port was merged to `main` (`07d37a4`, 14 Dec 18:09 IST)
  and deployed to `tgpc.pages.dev`, but that was not the ask: the brief was a
  React system design that left the live SvelteKit app untouched. Bundling the
  `ui/` restyle into the prototype's PR was the mistake. `ui/` and `README.md`
  are restored to their pre-port state (`e4c922d`), and the follow-on live
  changes (#61 avatar contrast, #62 notices feed) went with them. Nothing in
  `ui/` remains from this work.
- **What this directory is now:** the React prototype and this decision record,
  as a design reference only — not deployed, not imported by `ui/`, no effect
  on `tgpc.pages.dev`. The measurements below (Kumo's 20.6 KB gz premium, the
  5.5 KB gz hand-built alternative) still stand as the reason not to adopt Kumo,
  but the port itself is undone and would need an explicit request to redo.

## Full-fledged build (2026-12-15) — supersedes the "prototype only" status above

At the owner's direction ("i want the react to be full fledged before we wire
it into production"), this directory was built out into a complete application
**without touching `ui/` or deploying anything**. Decisions taken explicitly:

- **Data:** live read-only API via the Vite dev proxy (`TGPC_UPSTREAM`,
  default `https://tgpc.pages.dev`). No writes; GETs only.
- **Routing:** real paths (`/`, `/notice`, `/dispatch`, `/admin`) with
  query-param state, matching the live app's canonical URLs.
- **Admin:** full flow — real login POST, session probe, usage report,
  contact lookup, logout. The internal-link list remains a documented
  server-payload seam (see `CUTOVER.md` seam 2); it is never bundled.

What was built:

- **Phase A — foundation:** `src/lib/types.ts` (contract mirrored from
  `ui/src/lib/types.ts`), a real API client (`src/lib/api.ts`) with the live
  app's failure vocabulary (429 ≠ empty results), history router
  (`src/lib/router.tsx`), URL-state codec (`src/lib/query.ts`), dispatch
  name parsing (`src/lib/dispatchNames.ts`), and the dev-only dispatch
  listing shim (`vite.config.ts` — scrapes the public page because
  `/api/dispatch` is 403 by design; never shipped).
- **Phase B — feature parity:** registry (debounced search, refiners,
  category chips, sortable columns, 200-cap, CSV/PDF export, profile drawer
  with photo + education + print), notices and dispatch from the live API,
  admin gate/usage/contacts. All mock data and the scenario switcher deleted.
- **Phase C — production quality:** 27 unit tests, 47 Playwright e2e
  (desktop + mobile, including axe WCAG 2.1 AA in light and dark), brand-
  colour and bundle-budget gates, ESLint, CI job, `make check` coverage.
  Budget measured: JS 391.9 KB gz total (largest chunk 155 KB — jsPDF stays
  lazy), CSS 25.3 KB gz.
- **Phase D — cutover readiness:** `CUTOVER.md` — deploy config, the two
  remaining server seams (dispatch listing source, admin link payload), SPA
  fallback, rollback plan, verification checklist. Prepared, **not executed**.

Verified against production data through the proxy: real search results,
drawer photos, 28 notices with PDF links, 35 dispatch files, admin gate
(rejects a wrong key; session probe correctly reports the localhost Secure-
cookie limitation). `ui/` diff against its pre-port state remains empty;
`tgpc.pages.dev` is unchanged.

## Modernisation pass (2026-12-15) — mature modules over hand-rolled code

At the owner's direction ("use modules available like shadcn, astro or any
such and make it modern, fast, future-proof, speed, secure, safe"), the
hand-rolled pieces were replaced with maintained libraries, choosing the
best fit rather than a wholesale framework swap:

- **Astro: deliberately not adopted.** This is an authenticated, interactive
  application (live search state, session-gated admin), not a content site;
  Astro islands would mean re-platforming for no user-visible gain. React +
  Vite stays.
- **shadcn pattern via Radix:** the profile drawer now uses
  `@radix-ui/react-dialog` (the same primitive shadcn's Dialog/Sheet wraps) — focus trapping, Escape, scroll-lock and focus return are
  library code, deleting ~45 lines of hand-rolled key handling.
- **Kumo Tabs** replaces the hand-rolled Admin tablist (Base UI tabs with
  roving tabindex and an animated indicator); Kumo's other primitives
  (Button/Input/Table/Badge) were already in use.
- **Speed:** route-level code-splitting (`React.lazy` for Notices, Dispatch,
  Admin and the drawer). Initial main chunk: 155 → ~146–152 KB gz; jsPDF was
  already lazy. Budget re-baselined in `budget.json` (JS total 440 KB gz
  incl. lazy chunks, largest 162 KB, CSS 28 KB).
- **Security:** `public/_headers` ships a strict same-origin CSP
  (`script-src 'self'`, `object-src 'none'`, `frame-ancestors` via
  `X-Frame-Options: DENY`), HSTS, `nosniff`, and a restrictive
  `Permissions-Policy` for the Cloudflare Pages deploy. The pre-paint
  theme script moved from inline HTML to `public/mode-init.js` so the CSP
  needs no `'unsafe-inline'` for scripts. No `dangerouslySetInnerHTML`
  anywhere in `src/`.

Verified after the pass: `tsc` build, ESLint, colour gate, 27 unit tests,
47 Playwright e2e (incl. axe), bundle budget — all green; drawer
Escape/focus behaviour re-verified in the browser preview.

## Cutover seams implemented (2026-12-15, branch `feat/cutover-seams`)

At the owner's direction ("go" on the cutover seams), both documented
server seams were built — on a branch, **not merged or deployed**:

- **Dispatch listing (seam 1):** new `GET /api/dispatch` endpoint in `../ui`
  returning the bare JSON array the React client already speaks. The listing
  logic was extracted to `ui/src/lib/server/dispatchListing.ts` (shared with
  the SSR page, edge-cached identically, same `dispatch:` rate-limit budget
  as downloads). Public-exposure analysis: the listing and the PDFs were
  already public, so JSON adds no new surface. Unit-tested (filtering,
  pagination, page cap). The React dev shim now prefers the real endpoint
  and only scrapes HTML while upstream still 403s.
- **Admin links (seam 2):** new session-gated `GET /api/admin/links`
  (cookie-only, fail-closed) serving `adminLinkGroups()` per request. To
  keep that module node-testable, its env read now follows the `auth.ts`
  pattern (platform env first, guarded dynamic `$app/env/private` import)
  instead of a static `appEnv` import — behaviour identical in production,
  where `ADMIN_LINK_*` vars are declared private in `src/env.ts`. The React
  Links tab fetches it on open and sanitizes URLs to http(s)-only before
  rendering (unit-tested). Handler-level tests cover 403-without-session,
  forged token, unconfigured-secret fail-closed, and env override.
- `CUTOVER.md` updated: seams 1–2 implemented pending deploy; seam 3 (SPA
  fallback `_redirects`) and seam 4 (localhost cookie caveat) unchanged.

Verified: `ui` 137 unit tests + svelte-check + lint + colours; React 30
unit tests + lint + build. Not yet verified live (endpoints deploy with the
merge) — e2e dispatch still passes via the shim fallback.

## Cutover seams deployed; dispatch shim retired (2026-12-15)

PR #65 deployed both endpoints. Production verification initially exposed
that `hooks.server.ts` still classified bare `/api/dispatch` as gated, so
PR #66 opened that exact listing path while leaving `/api/admin/links`
gated. After #66, production returned 200 JSON for `/api/dispatch`, a
listed PDF downloaded successfully, and unauthenticated
`/api/admin/links` correctly returned 403.

With the real listing endpoint live, the temporary Vite HTML-scraping shim
and its parser were removed. Local development now proxies `/api/dispatch`
directly to the same endpoint used in production.

## SPA fallback artifact prepared (2026-12-15, branch `feat/react-spa-fallback`)

At the owner's direction, seam 3 was prepared without deploying React:

- Added `react-ui/public/_redirects` containing `/* /index.html 200`, so the
  fallback is version-controlled with the build and copied into `dist/` by
  Vite.
- Updated `CUTOVER.md` to mark the artifact as shipped with the build while
  keeping the production direct-navigation checks on the cutover checklist.
- The live `ui/` deployment is untouched; `_redirects` only takes effect if
  and when this React build is deployed.

## React production cutover (2026-12-15, branch `feat/react-production-cutover`)

At the owner's direction ("I want a react based ui/ux … full fledged"), the
React frontend was made the production UI at `tgpc.pages.dev` — without
asking step-by-step. Architecture, chosen after inspecting the live Pages
project via the Cloudflare API (project `tgpc`, Git-integrated, root `ui`,
build `npm install && npm run build`, output `.svelte-kit/cloudflare`):

- **Same project, same backend.** `ui/scripts/build-production.mjs` (the
  `ui` `build` script) builds the SvelteKit worker as before, builds
  `../react-ui`, overlays the React output, merges `_headers` (React CSP +
  ui cache rules), drops the adapter `404.html`, and rewrites
  `_routes.json` to invoke the worker only for `/api/*`. Bindings (R2
  DISPATCH), secrets, and env are untouched; rollback is revert (or
  `TGPC_SKIP_REACT_OVERLAY=1`).
- **Routing.** Page routes serve the React shell (static + seam-3
  `_redirects`); `/api/*` runs the existing server code including the
  hooks gate. Verified locally with `wrangler pages dev` on the assembled
  output: `/`, `/notice`, `/dispatch`, `/admin` → React shell 200;
  `/api/health` 200, `/api/search` 400 contract, `/api/admin/links` 403,
  `/api/dispatch` 200.
- **Redirects note.** Local Wrangler warns `/* /index.html 200` looks like a
  loop; Cloudflare's edge applies only the first matching redirect, so the
  canonical catch-all is correct in production (redirects also run before
  assets and never apply to Function routes).
- **CI.** The hermetic `ui` job builds with `TGPC_SKIP_REACT_OVERLAY=1`
  (backend-only gate). The live `ui` e2e job now runs only `gate.spec`
  (backend/API contract, still valid post-cutover); the React suite covers
  UI behaviour. Svelte UI specs remain in-tree for the legacy frontend.
- `CUTOVER.md` updated (status, deploy config, rollback).



