# AGENTS.md — Repository Guidelines

These instructions apply to any human or AI agent working in this repository.

## Project

TGPC RPh Index — public search portal for the Telangana State Pharmacy Council
pharmacist registry. React 19 + Tailwind v4 client and a TypeScript Worker API
(`react-ui/`), Python scraping/enrichment pipeline (`tgpc/`). Pushes to `main`
auto-deploy to Cloudflare Pages (`tgpc.pages.dev`).

## MANDATORY: Design Tokens & Colours

Every screen, component, export and new UI code MUST use the approved palette
and semantic tokens in `react-ui/BrandColors.md`. Do not invent new hex values.

- **Brand accent:** TGPC green `#00cc66` (logo mark, accents) and `#00b359`.
- **Primary UI:** emerald `#067647` (light) / `#34d399` (dark) via
  `var(--t-primary)`; white on `#067647` passes AA, white on `#00cc66` does not.
- **Neutrals:** slate scale (`#f8fafc` … `#0f172a`) plus dark page `#0b1220`,
  mapped to `--t-bg`, `--t-card`, `--t-surface`, `--t-border`, `--t-ink`,
  `--t-muted`, `--t-link`.
- **Danger/info:** `#d92d20`/`#b42318` and `#175cd3`/`#84adff`; soft tints via
  tokens.
- **Data categories:** `CATEGORY_COLORS` in `react-ui/src/lib/colors.ts`
  (blue, emerald, violet, rose, amber, slate); always pair a coloured dot with
  ink/muted text.

**Rules:**
- Prefer semantic `--t-*` tokens (`var(--t-ink)`, `var(--t-primary)`, etc.) and
  the component classes in `react-ui/src/app.css`.
- Small text uses ink/muted tokens; brand hues remain fills, tints, dots and
  borders. Full guidance: `react-ui/BrandColors.md` (single source of truth).
- Enforced by `cd react-ui && npm run check:colors` — must stay at 0 offenders.
- Fonts are self-hosted latin variable subsets in `react-ui/public/fonts/`
  (Inter, Inter Tight, Geist Mono; SIL OFL).

## Commands

- All gates at once: `make check` — runs eslint, the brand-colour gate, unit
  tests, the production build + bundle budget, ruff, mypy and
  pytest-with-coverage, and exits non-zero if any fails. It runs *all* of them
  rather than stopping at the first, so one run tells you everything you broke.
  Needs `react-ui/node_modules` and a `.venv` with `ruff`, `mypy`, `pytest`,
  `pytest-cov`.
- Frontend dev: `cd react-ui && npm run dev`
- Type check: `cd react-ui && npx tsc -b` (must stay at 0 errors; the build
  runs it first)
- JS/TS lint: `cd react-ui && npm run lint` (eslint over client, worker,
  tests and scripts, 0 errors)
- Brand-color gate: `cd react-ui && npm run check:colors` (0 offenders)
- Bundle budget: `cd react-ui && npm run check:budget` (after `npm run build`;
  limits in `react-ui/budget.json`; client assets only)
- Dependency audits: `make audit` (npm high + pip-audit; needs network). CI
  enforces the same gates; policy in `docs/DEPENDENCIES.md`.
- Unit tests: `cd react-ui && npm run test:unit` (Vitest client + `node:test`
  worker)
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
- When verifying UI changes, the page must load 200 and `npx tsc -b` plus `npm run lint` must stay clean.

## Email Format (standing rule)

- Every records email uses the DEFAULT `make scrape` pipeline report format —
  no custom formats, period. Send via `Manager.email_record_list(reg_ids)`,
  which builds `_last_update_details` and delegates to `sync_to_email()`.