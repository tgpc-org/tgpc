# TGPC RPh Index

Unofficial, free search portal for the Telangana State Pharmacy Council (TGPC)
pharmacist registry — **[tgpc.pages.dev](https://tgpc.pages.dev)**.

The council publishes its register through a form-based lookup. This project
scrapes it into a queryable dataset — **91,048 registrations** as of 2026-10-23
(77,049 active, 13,998 inactive, 1 unstatused) — enriches every record with
photo, gender, validity and status, and serves it through a fast, mobile-first
search UI. A record opens in an in-page drawer; the portal has no public
profile URLs.

## What it does

- **Search** by name or RPC number (as printed on the certificate), debounced, ranked by
  prefix match; refine by RPC / name / father's name / gender / category /
  status / validity; filter by six categories (BPharm, DPharm, MPharm, PharmD,
  QC, QP); sort any column; export the current result set as CSV or PDF.
- **Record drawer** — selecting a result opens the profile (photo, education,
  work experience, DG contact section) over the search page, with print. No
  address-bar URL, no separate page: profiles are deliberately not addressable.
- **Notices** and **dispatch lists** from the council, with PDF links. Notices
  are also published as an Atom feed at `/notice/feed.xml`, so they can be
  followed in a reader instead of re-checking the page.
- **Health**: `/api/health` reports database latency and data freshness. Check
  it in a browser when you want to know whether the portal is working.

## Stack

| Piece | Technology |
|---|---|
| Frontend | SvelteKit 3, Tailwind CSS v4, TypeScript |
| Data | Supabase (Postgres + RPC + Storage) |
| Files | Cloudflare R2 (photos, dispatch PDFs) |
| Hosting | Cloudflare Pages (push to `main` deploys) |
| Pipeline | Python 3.12 (CI), requests + BeautifulSoup + supabase-py |
| Tests | `pytest` (298), `node:test` (107), Playwright e2e |

## Repository layout

```
tgpc/
├── ui/                  # SvelteKit app (search, profiles, notices, dispatch, admin)
│   └── src/
│       ├── routes/      # pages + /api/* proxies
│       └── lib/         # shared client code, server-only helpers, tests
├── tgpc/                # Python pipeline: scrape → enrich → sync
├── scripts/             # DG contact fetch tooling, VM/VPS helpers
├── tests/               # Python test suite
├── supabase/migrations/ # Schema, RLS, RPCs, shared rate limiter
├── docs/security/       # Audit findings + resolution log
└── ARCHITECTURE.md      # Technical documentation (single source of truth)
```

## Local development

### Frontend

```bash
cd ui
npm ci
npm run dev            # http://localhost:5173
```

Node is pinned to the version in `ui/.node-version` (24.x) — the same file
Cloudflare Pages reads, so CI and production cannot drift.

Public variables are resolved at runtime (`ui/src/env.ts`), so the dev server
needs no secrets; the `/api/*` proxies read `SUPABASE_URL` and
`SUPABASE_SECRET_KEY` from the environment.

### Pipeline

```bash
python3 -m venv .venv && .venv/bin/pip install -e .   # floors from pyproject.toml
uv sync                # or: the exact graph from uv.lock
make check             # every quality gate (needs the dev tools below)
make scrape            # scrape → sync every destination → enrich → capture new dispatch lists
make sync              # re-sync data/rph.json without scraping
make dispatch          # copy newly published council dispatch-list PDFs into R2
make quota             # free-tier usage for Supabase / R2 / Resend / Drive
make logs              # newest run log (FOLLOW=1 to tail it)
make scheduler-install # daily scrape LaunchAgent (06/10/14/18 IST; needs an Indian IP)
make run-status        # last run's outcome: status, egress IP, duration
```

`make check` also needs the dev tools, which are not runtime dependencies:
`.venv/bin/pip install ruff mypy pytest pytest-cov`.

Credentials come from environment variables, then the macOS Keychain, then a
local file (see `tgpc/utils.py`). Data artifacts live under `data/` and are
gitignored — the repository holds code only.

## Checks

```bash
make check             # all eight gates below, UI + Python, in one command

# Frontend (from ui/)
npm run check          # svelte-check, must stay at 0 errors
npm run lint           # eslint
npm run check:colors   # brand-color gate, must stay at 0 offenders
npm run test:unit      # node:test
npm run check:e2e      # type-check the Playwright specs
npm run test:e2e       # Playwright against production (PROD_URL to override)

# Python (from the repo root)
ruff check . && ruff format --check .
mypy                                      # type check tgpc/, config in pyproject.toml
pytest tests/ --cov --cov-fail-under=75   # coverage gate, see pyproject.toml
```

CI runs the same gates on every push to `main`/`dev` (`.github/workflows/ci.yml`),
plus `npm audit` / `pip-audit` dependency scans. Dependabot groups weekly
minor/patch updates.

## Documentation

| Document | Contents |
|---|---|
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | Everything: routes, data access, caching, rate limits, pipeline phases, CI |
| [`DESIGN.md`](./DESIGN.md) | Why the system is shaped this way: goals, failure posture, decisions, trade-offs |
| [`AGENTS.md`](./AGENTS.md) | Rules for contributors and AI agents (brand colors, commands, email format) |
| [`CLAUDE.md`](./CLAUDE.md) | Entry point for Claude Code — points at the two documents above |
| [`DG_PIPELINE.md`](./DG_PIPELINE.md) | DG contact-capture pipeline (captcha flow, dashboard, CLI) |
| [`CODE_REVIEW.md`](./CODE_REVIEW.md) | Historical review findings and their resolutions |
| [`ui/src/lib/BrandColors.md`](./ui/src/lib/BrandColors.md) | Brand palette and contrast-safe usage |

## Disclaimer

**NO LIABILITY.** This is an unofficial, third-party tool — not affiliated with
TGPC or any government body. Data is for reference only; verify everything
against official sources before relying on it. Operated under fair dealing
(Indian Copyright Act, 1957, Section 52).
