# CLAUDE.md — entry point for Claude Code

TGPC RPh Index: public search portal for the Telangana State Pharmacy Council
pharmacist registry — React frontend + TypeScript Worker API (`react-ui/`), Python pipeline (`tgpc/`),
Supabase, Cloudflare Pages.

**Read these first, and treat them as the source of truth.** This file
deliberately does not restate them: duplicated instructions drift (this file
used to carry its own command list, palette table and test counts — the counts
had gone stale).

1. `AGENTS.md` — working rules: mandatory brand colors, commands, workflow,
   email format.
2. `ARCHITECTURE.md` — full technical context: routes, data access, caching,
   rate limits, pipeline phases, CI.

## Non-negotiables

- **Brand colors only.** Use `TGPC` from `react-ui/src/lib/colors.ts`; never invent
  hex values. `cd react-ui && npm run check:colors` must stay at 0 offenders. Full
  palette and the contrast rule (brand hues are fills/tints/borders, small
  text uses ink tokens): `react-ui/BrandColors.md`.
- **Do not commit or push unless explicitly asked.**
- **Gates before claiming done:** `cd react-ui && npx tsc -b` (0 errors),
  `npm run lint`, `npm run test:unit`, `npm run build && npm run check:budget`;
  from the repo root `ruff check .`, `ruff format --check .`, `mypy`,
  `pytest tests/`. `make check` runs all of them.
- **No data keys in the browser.** Every read goes through a rate-limited
  `/api/*` Worker; client code must use the typed helpers in
  `react-ui/src/lib/api.ts` (relative same-origin URLs), and never a database
  client — see `ARCHITECTURE.md`, "Data access".

## Where things live

| Area | Path |
|---|---|
| Registry search, profile drawer, exports | `react-ui/src/pages/`, `src/components/` |
| URL state (query, refiners, sort, valid-till) | `react-ui/src/lib/query.ts` |
| Public API (search, refine, record, stats, dispatch, health) | `react-ui/worker/routes/` |
| Server-only helpers (auth, rate limits, records, edge cache) | `react-ui/worker/lib/` |
| Scrape → enrich → sync pipeline | `tgpc/` (`python3 -m tgpc update`) |
| Schema, RLS, RPC SQL | `supabase/migrations/` |

## Task-specific docs

- DG contact pipeline: `DG_PIPELINE.md` (runs on this Mac — `make dg-local`)
- Security findings + resolution log: `docs/security/`
- Historical review items: `CODE_REVIEW.md`
