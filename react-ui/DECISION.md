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

