# AGENTS.md — Repository Guidelines

These instructions apply to any human or AI agent working in this repository.

## Project

TGPC RPh Index — public search portal for the Telangana State Pharmacy Council
pharmacist registry. SvelteKit 3 + Tailwind v4 + Supabase frontend (`ui/`),
Python scraping/enrichment pipeline (`tgpc/`). Pushes to `main` auto-deploy to
Cloudflare Pages (`tgpc.pages.dev`).

## MANDATORY: Brand Colors

Every screen, component, export, and new UI code MUST use only the in-house TGPC
colors. Do not invent or hardcode any new hex values.

| Token | Hex | Usage |
|---|---|---|
| tgpc green | `#00cc66` | Primary, active states |
| tgpc red | `#ef4444` | Destructive, inactive |
| tgpc grey | `#9ca3af` | Secondary text ("Index") |
| tgpc blue | `#2563eb` | Links, RPC numbers |

Supporting neutrals: `#111827` text, `#6b7280` muted, `#e5e7eb` border,
`#f4f4f5` rows, `#ffffff` bg, `#00b359` green-dark, `#f3f4f6`/`#f8f9fa`/
`#f9fafb` surfaces, `#374151` soft ink, `#d1d5db` soft border. Brand
red/green may also appear as alpha tints: `rgba(239,68,68,a)` /
`rgba(0,204,102,a)`.

**Rules:**
- Prefer the `TGPC` export from `ui/src/lib/colors.ts` (`TGPC.green`, etc.).
- Do NOT use off-brand colors such as `#dc2626` or `#16a34a`.
- Contrast rule: brand hues are **fills, tints, dots and borders**; small text
  uses the ink/muted tokens (brand green/red/grey fail WCAG AA as small text,
  and white-on-brand fills fails too). Full table:
  `ui/src/lib/BrandColors.md` → "Contrast-Safe Usage".
- Full details: `ui/src/lib/BrandColors.md` (single source of truth).
- Enforced by `cd ui && npm run check:colors` — must stay at 0 offenders.
- Exception: `CATEGORY_COLORS` in `ui/src/lib/colors.ts` are brand-derived
  data-visualization hues (already on-palette).

## Commands

- All gates at once: `make check` — runs every gate below (5 UI + 4 react-ui +
  ruff + mypy + pytest-with-coverage) and exits non-zero if any fails. It runs
  *all* of them rather than stopping at the first, so one run tells you
  everything you broke. Needs `ui/node_modules`, `react-ui/node_modules` and a
  `.venv` with `ruff`, `mypy`, `pytest`, `pytest-cov`.
- Frontend dev: `cd ui && npm run dev`
- Type check: `cd ui && npm run check` (svelte-check, must stay at 0 errors)
- JS/Svelte lint: `cd ui && npm run lint` (eslint, 0 errors; `require-each-key`
  warnings are accepted debt)
- Brand-color gate: `cd ui && npm run check:colors` (must stay at 0 offenders)
- Bundle budget: `cd ui && npm run check:budget` (runs after `npm run build` in
  CI; limits in `ui/budget.json`)
- Dependency audits: `make audit` (npm high + pip-audit; needs network). CI
  enforces the same gates; policy in `docs/DEPENDENCIES.md`.
- Unit tests: `cd ui && npm run test:unit`
- Python tests: `pytest tests/ --cov --cov-fail-under=75` from the repo root
  (coverage gate over `tgpc/`; CI fails below 75%).
- Python types: `mypy` from the repo root (config in `pyproject.toml`, checks
  `tgpc/`; must stay at 0 errors).
- Data pipeline: `make` targets (see `Makefile`); run via `cd tgpc` as needed.
- Run logs: `make scrape` / `make sync` tee full output to `data/logs/`
  (gitignored, newest 30 kept); `make logs` shows the latest scrape.

## Workflow

- Do not commit or push unless explicitly asked.
- Before claiming a change is clean, run `make check` (all gates in one
  command) rather than a subset — the gates it skips are the ones that break.
- When verifying UI changes, the page must load 200 and `svelte-check` must not introduce new errors.

## Email Format (standing rule)

- Every records email uses the DEFAULT `make scrape` pipeline report format —
  no custom formats, period. Send via `Manager.email_record_list(reg_ids)`,
  which builds `_last_update_details` and delegates to `sync_to_email()`.