# TGPC RPh Index — React prototype (Phase 1)

A standalone React rebuild of the public registry page, used to judge the
Cloudflare/Kumo aesthetic before any decision about the real app.

**Nothing here is connected to the live registry.** Every row in `src/data/records.ts`
is fictional mock data shaped like `PharmacistRecord` so Phase 2 can swap the
source without touching the components.

The production SvelteKit app in `../ui` is untouched.

## Run

```bash
npm install
npm run dev      # http://localhost:5199
npm run build    # typecheck + production build
```

## What Phase 1 covers

- Header with hairline border, brand mark, nav, mode toggle
- Registry snapshot strip (registrations / contact records / last sync / freshness)
- Search input + category filters
- **Desktop**: results table with hairline rows, tabular numerals, status dot badges
- **Mobile**: card list with the same data, scrolling category chips, stacked
  search, 56px touch targets
- Kumo `SkeletonLine` loading rows (both layouts)
- Blueprint-grid empty state
- Record drawer (Escape to close)
- **States**: loading skeleton, empty result, hard failure with nothing cached,
  failed refresh that keeps the cached rows readable, offline (real
  `online`/`offline` events), and aging/stale snapshot banners
- Retry path that re-attempts the load and restores the table
- **Refiners**: RPC (prefix), name, father name, gender, status, valid-till date;
  desktop shows them in one row, mobile behind a collapsible "Refine" toggle with
  an active-count badge and Clear
- **Paging**: 50 rows mount at a time with "Load more · N remaining", reset on
  any filter change, and the cap notice once the 200-row ceiling is reached
- **Exports**: CSV and PDF buttons in the Results header, disabled when nothing
  matches. Both serialise the capped result set plus a `#`-comment header naming
  the query, the counts and the active filters; PDF loads jsPDF on demand
- **Notices**: search + year tabs, dense table on desktop and stacked cards on
  mobile, PDF links marked with a red dot and tint
- **Dispatch list**: search + year tabs, 2/3/4-up card grid, file size, "may be
  stale" tag, 40 cards at a time with Load more
- **Admin**: locked gate (staff key), listing what sits behind it — no fake
  authentication, since the live page authorises server-side
- **Navigation**: hash routes (`#/registry`, `#/notices`, `#/dispatch`,
  `#/admin`), active underline, mobile nav on a second header row. The registry
  keeps its state while you are on another page

Not yet built: real search, real auth, and live data for any page.

### Mock-data vocabulary

Rows follow the real public schema, so statuses are `Active` / `Inactive`
(`../ARCHITECTURE.md`) and each record carries a `gender`. `records.ts` holds
210 rows — deliberately past `MAX_SEARCH_RESULTS` (200) — so the truncated
result path can be inspected without a backend. Refiner semantics are copied
from `../ui/src/routes/api/refine/+server.ts` (prefix match on RPC, contains on
names, `DD/MM/YYYY` in, unparsable dates reported but never applied).

`mobile-preview.html` frames the app at 390 × 780 for checking the phone layout
without resizing the browser window; `desktop-preview.html` frames it at
1100 × 900 for the table layout.

### Breakpoints

| Width | Layout |
|---|---|
| < 768 | Card list, stacked search, scrolling category chips with a fade edge, refiners collapsed behind the `Refine` toggle |
| 768–1023 | Table, refiners still collapsed (six inline fields do not fit), expanded state uses a 3-up grid |
| ≥ 1024 | Table, refiners inline in a single row |

Uppercase micro-labels use one of two scales only: 11px/0.08em for page-level
labels and table heads, 10px/0.12em inside the refiner row.

## Inspecting the states

The footer carries a prototype-only switch (`State`: Ready / Loading / Error /
Refresh failed / Offline / Aging / Stale). Each one drives the same code path the
real page will use, just with a simulated 600 ms round trip:

| State | What it shows |
|---|---|
| Ready | Loaded table, fresh snapshot |
| Loading | Skeleton rows, held open so the state can be studied |
| Error | Nothing cached: banner, blueprint "Results unavailable", Retry |
| Refresh failed | Cached rows stay readable behind a banner naming the load time |
| Offline | Same as refresh failed, with connectivity wording; also triggers from a real `offline` event |
| Aging / Stale | Snapshot 40h / 3d old, past the production 36h and 72h thresholds |

Freshness thresholds are copied from `../ui/src/lib/freshness.ts` so the labels
match the live header.

## Stack

| Piece | Version |
|---|---|
| React | 19.3 |
| @cloudflare/kumo | 2.20 |
| Tailwind CSS | 4.3 |
| Vite | 8.4 |

Kumo ships Cloudflare orange as its brand colour. `src/app.css` remaps the
semantic brand tokens to TGPC green so every Kumo component renders on-palette.

## Measured cost (production build, gzip)

| Asset | This prototype | Current Svelte app budget |
|---|---|---|
| JS (initial) | 159 KB (508 KB raw) | 360 KB / 140 KB per chunk |
| CSS | **26.1 KB** (170 KB raw) | **12 KB** |
| JS (lazy, PDF only) | 130 KB jsPDF + 47 KB html2canvas + 12 KB purify + 10 KB autotable | n/a — same library, also lazy |

The CSS ceiling is the one that fails: Kumo's token + component stylesheet is
~2x the entire current CSS budget. That is the main technical objection to
adopting Kumo wholesale, independent of the React question.

`DECISION.md` carries the full measurement — including the same app built with
Kumo removed (**5.5 KB gz CSS**), which is what the design language itself
costs — and the resulting recommendation.

The PDF path is a deliberate deviation from the live exporter:
`../ui/src/lib/exporters.ts` draws the title in brand green (2.1:1 on white)
and white on green in the table head (also 2.1:1); the prototype uses ink for
both and keeps green as the head fill only. Striped rows use brand `#f4f4f5`
instead of `#f7f7f7`, and the header/footer greys are `#6b7280` / `#9ca3af`
rather than unlisted `#646464` / `#969696`.

## Phase 2 (only if the design is approved)

1. Replace `src/data/records.ts` with a Supabase query over the same public
   columns (see `../ui/src/lib/db/records.ts`).
2. Recreate `/api/search`, `/api/refine` as Pages Functions.
3. Re-port the remaining surfaces (notices, dispatch, admin) before any cutover.
4. Delete the prototype-only `ScenarioSwitch` from the footer.
