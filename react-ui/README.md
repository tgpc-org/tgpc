# TGPC RPh Index — React application

A full React rebuild of the public pharmacist registry portal — registry
search, notices, dispatch lists and the staff admin — built to feature parity
with the live SvelteKit app in `../ui`, against the same public API.

**Not deployed.** `tgpc.pages.dev` continues to serve `../ui`. This app is
developed and verified against the live read-only API through the Vite dev
proxy; nothing here touches production. See `CUTOVER.md` for what a cutover
would involve (two server seams remain), and `DECISION.md` for how this came
to be and what it cost to measure.

## Run

```bash
npm install
npm run dev      # http://127.0.0.1:5199 — proxies /api/* to tgpc.pages.dev
npm run build    # typecheck + production build → dist/
```

Set `TGPC_UPSTREAM` to point the dev proxy at a preview deployment instead of
production. The proxy is read-only in practice (the app only issues GETs,
plus the admin login/logout POST/DELETE).

## Gates

| Command | What it checks |
|---|---|
| `npm run lint` | ESLint (TypeScript + React hooks) |
| `npm run check:colors` | every hex in `src/` is on the sanctioned palette (`../ui/src/lib/BrandColors.md`) |
| `npm run test:unit` | 27 unit tests over the pure modules (query codec, ranking, CSV hardening, dispatch names, dates/freshness) |
| `npm run build` + `npm run check:budget` | typecheck, build, gzip budget (`budget.json`) |
| `npx tsc -b` | typecheck (also part of build) |

All of the above also run in CI (`.github/workflows/ci.yml`, `react-ui` job)
and in `make check` at the repo root.

On-demand (hits the live API — do not gate merges on it):

```bash
npm run test:e2e   # Playwright: 47 tests, desktop + mobile, incl. axe a11y
```

## How it maps to the live app

| Live (`../ui`) | Here |
|---|---|
| `routes/+page.svelte` + `lib/api.ts`, `searchUrl.ts`, `exporters.ts` | `src/pages/Registry.tsx`, `src/lib/api.ts`, `query.ts`, `exporters.ts` |
| `routes/notice/` | `src/pages/Notices.tsx` |
| `routes/dispatch/+page.server.ts` (R2 listing) | `src/pages/Dispatch.tsx`, backed by `GET /api/dispatch` in `../ui` (see CUTOVER.md seam 1) |
| `routes/admin/` + `/api/admin`, `/api/usage`, `/api/admin/contacts` | `src/pages/Admin.tsx` (link list = CUTOVER.md seam 2) |
| `lib/components/ProfileSidebar.svelte` | `src/components/RecordDrawer.tsx` |
| Hash-free canonical URLs `/?q=&cat=&sort=` | same, via `history` router |

Failure vocabulary is identical to the live client on purpose: a 429 or a 502
is reported as "unavailable", never as "no such pharmacist".

## Layout behaviour

| Width | Layout |
|---|---|
| < 768 | Card list, stacked search, scrolling category chips with a fade edge, refiners collapsed behind the `Refine` toggle |
| 768–1023 | Table, refiners still collapsed (six inline fields do not fit), expanded state uses a 3-up grid |
| ≥ 1024 | Table, refiners inline in a single row |

Uppercase micro-labels use one of two scales only: 11px/0.08em for page-level
labels and table heads, 10px/0.12em inside the refiner row.

## Stack

| Piece | Version |
|---|---|
| React | 19.3 |
| @cloudflare/kumo | 2.20 |
| @radix-ui/react-dialog | 1.3 (drawer primitives) |
| Tailwind CSS | 4.3 |
| Vite | 8.4 |

Routes (Notices/Dispatch/Admin) and the profile drawer are lazy-loaded, so
the initial bundle is the registry shell only. Production security headers
(strict same-origin CSP, HSTS, `nosniff`) ship in `public/_headers`.

Kumo ships Cloudflare orange as its brand colour. `src/app.css` remaps the
semantic brand tokens to TGPC green so every Kumo component renders on-palette.

## Measured cost (production build, gzip, 2026-12-15)

| Asset | This app | Budget (`budget.json`) | Live Svelte app budget |
|---|---|---|---|
| JS total | 419.9 KB (initial main chunk ~146 KB; rest lazy incl. jsPDF) | 440 KB | 360 KB |
| Largest chunk | 146 KB (main) | 162 KB | 140 KB |
| CSS | 25.3 KB | 28 KB | 12 KB |

jsPDF + autotable (~190 KB gz across lazy chunks) load on first PDF export
only; the initial bundle pays nothing for them. The CSS ceiling remains the
known cost of Kumo's token + component stylesheet — see `DECISION.md` for the
5.5 KB gz hand-built alternative measurement. That trade-off is a cutover
decision, not a build blocker.

## Notes

- **Admin session on localhost:** the login cookie is `Secure`, which some
  browsers refuse over plain http on `localhost`. The Admin page probes the
  session after login and says so if it did not stick. On the HTTPS origin
  this does not arise (CUTOVER.md seam 4).
- **Drawer print:** prints the profile card only (detached clone portal +
  print CSS), matching the live app.
- **Wordmark contrast:** the header logotype is below the large-text floor
  and is a documented WCAG 1.4.3 exemption (`../ui/src/lib/BrandColors.md`
  rule 6); the axe suite disables only `color-contrast` for that reason and
  the brand gate still polices the palette.
