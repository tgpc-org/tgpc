# TGPC — Architecture & Developer Context

> **IMPORTANT:** Before making ANY code change, read this document fully and update it when done. This file is the single source of truth for context across sessions.

---

## Repository Overview

Code-only repository for the **Telangana Pharmacy Council (TGPC)** pharmacist registration search tool. Tracks source code but excludes data artifacts (e.g., `data/rph.json`, `data/update_details.json`, `data/webp/`, sweep JSONLs), credentials, and IDE files.

The project consists of:
- **Python pipeline** (`tgpc/`) — scrapes data from the Telangana Pharmacy Council website, syncs to Supabase, Cloudflare R2, Google Drive, GitHub Release, and sends email notification
- **Frontend** (`react-ui/`) — production website served via Cloudflare Pages (React + a TypeScript Worker API)
- **Documentation** (`ARCHITECTURE.md`, `CODE_REVIEW.md`, `README.md`)

---

## Directory Map

```
tgpc/
├── .github/workflows/rphsync.yml   # Manual CI: single job, scrapes + syncs to all destinations + email
├── .github/workflows/ci.yml        # Python (ruff/mypy/pytest/pip-audit) + react-ui (eslint/brand/tsc/tests/build/budget/npm audit) + e2e
├── .github/dependabot.yml          # Grouped weekly npm/pip/actions updates
├── .github/FUNDING.yml             # GitHub Sponsors + PayPal funding config
├── .pre-commit-config.yaml         # ruff lint/format + React eslint, typecheck and brand-color hooks
├── pyproject.toml                  # Package: tgpc-data-extraction v2.0.0, min-version deps (requires-python >=3.10)
├── uv.lock                         # Locked dependency graph (uv lock) — reproducible local installs; CI checks it is in sync
├── supabase/migrations/            # Version-controlled schema, RLS, RPC + hardening SQL
├── docs/security/                  # Security audit findings (JSON, with resolution log)
├── Makefile                        # scrape / sync / quota + scheduler targets (scheduler-install, dg-local, dg-pending)
├── .gitignore
├── ARCHITECTURE.md
├── README.md
├── CLAUDE.md                       # Agent quick context (commands, sync destinations, palette)
├── AGENTS.md                       # Agent working rules (brand palette, workflow, email format)
├── CODE_REVIEW.md
├── DG_PIPELINE.md                  # DG contact-pipeline deep dive (captcha capture, fetch-dg CLI, local batch runner)
├── data/
│   ├── rph.json                     # ~91K pharmacist records (JSON array) — gitignored
│   ├── update_details.json         # Sync diff summary — gitignored
│   ├── webp/                       # Per-record enrichment photos (WebP) — gitignored
│   ├── inactive_records.jsonl      # Inactive-sweep phase 1 output — gitignored
│   ├── now_active_from_inactive.jsonl # Inactive-sweep phase 2 output — gitignored
│   ├── dg_contacts.jsonl           # DG contact capture (PII) — gitignored
│   ├── dg_fetch_checkpoint.json    # DG fetch resume state — gitignored
│   ├── dg_raw/                     # Per-record DG raw snapshots — gitignored
│   ├── dispatch/                   # Scratch space for the download-upload-verify cycle — gitignored
│   └── backups/                    # Timestamped rph.json backups (R2-backed) — gitignored
├── tgpc/                           # Python package
│   ├── __init__.py                 # Imports Config, setup_logging, Scraper, Manager; __version__ = "2.0.0"
│   ├── __main__.py                 # CLI: python3 -m tgpc {update, sync, dispatch, enrich, retry-photos, fetch-dg, validate-dg, quota, creds} + WARP mgmt
│   ├── utils.py                    # Config dataclass, TGPCError/BlockedError, setup_logging, credentials (Keychain/env/file)
│   ├── progress.py                 # ProgressBar, Phase, heartbeat, BarHandler (TTY + CI-safe output)
│   ├── quota.py                    # Free-tier quota report (Supabase, R2, Resend, GDrive)
│   ├── scraper.py                  # Scraper, RateLimiter, PharmacistRecord, extractors, TLS adapter
│   ├── manager.py                  # Manager facade (~730 lines): restore, update orchestration, photo pipeline
│   ├── storage.py                  # R2Client, FileManager, BackupManager, validate_rph_backup, DataIntegrityError
│   ├── sync.py                     # Sync destination bodies: Supabase DB/Storage, R2, GDrive, Release, Email
│   ├── enrichment.py               # run_enrichment / enrich_new_records / process_records_sequential bodies + no-details-at-source report
│   ├── inactive_sweep.py           # Detect inactive→active reactivations (2-phase, resumable)
│   ├── enrich_actives.py           # Parallel enrichment + upsert of reactivated records
│   ├── details_dg.py               # DG getdetailsdg captcha flow → PII contacts; L1-L4 redundancy + --resume (~1390 lines)
│   ├── merge_refresh.py            # Post-scrape recompute of DG-merged rph columns (idempotent, warn-and-continue)
│   ├── dispatch.py                 # Council dispatch-list PDFs -> R2 `dispatch/` (name normalisation, upload, verify)
│   ├── run_status.py               # data/last_run.json + failure alert + "did today already succeed?" for the scheduler
│   ├── backfill_missing.py         # Blank-only column fills from the live source (strictly additive)
│   ├── dg_migration.sql            # rph_dg_contacts table DDL (service-role only, no anon grants)
│   └── dg_serial_int_migration.sql # rph_dg_contacts.serial_number TEXT -> INTEGER
├── scripts/                        # Standalone helpers (run from repo root)
│   ├── daily_scrape.sh             # Scheduled scrape entry point: lock, skip-if-done-today, caffeinate, launchd log (agent installed on demand)
│   ├── com.tgpc.scrape.plist       # LaunchAgent template (06/10/14/18 IST; __REPO__ filled in by make scheduler-install)
│   ├── dg_captcha_bench.py         # Fetch N live DG captchas, OCR-guess, dump for human labeling
│   ├── dg_local.sh                 # Nightly DG batch on this Mac (bounded batch, resumable, cloud sync)
│   ├── com.tgpc.dg.plist           # LaunchAgent template (01:30 IST; __REPO__ filled in by make dg-scheduler-install)
│   └── optimize_images.py          # Batch data/img/ → WebP q85, passport 413x531 resize
├── react-ui/                       # Production frontend: React client + API Worker
│   ├── index.html                  # Vite HTML shell (inline theme bootstrap in public/mode-init.js)
│   ├── public/fonts/               # Self-hosted Inter / Inter Tight / Geist Mono latin subsets (OFL)
│   ├── src/
│   │   ├── main.tsx                # React root mount
│   │   ├── App.tsx                 # Shell: header, route outlet, footer
│   │   ├── app.css                 # Tailwind v4 entry, @font-face, --t-* tokens + component classes
│   │   ├── pages/
│   │   │   ├── Registry.tsx        # Search page (URL-mirrored query state, drawer, exports)
│   │   │   ├── Notices.tsx         # Council notices (client-searched)
│   │   │   ├── Dispatch.tsx        # Dispatch PDFs (R2 listing via /api/dispatch)
│   │   │   ├── Login.tsx           # Public portal sign-in (Better Auth + allowlist)
│   │   │   └── Admin.tsx           # Password login + session-held admin surfaces (behind portal gate)
│   │   ├── components/             # Header, HeaderStats, SearchPanel, Refiners, ResultsTable,
│   │   │   │                       # MobileCards, RecordDrawer, ContactDetails, DatePicker,
│   │   │   │                       # ExportButtons, YearTabs, PageHeader, SearchField, EmptyState
│   │   │   └── ui/                 # shadcn-style token primitives: Card, Badge, Pill, Button,
│   │   │                           # Segmented, Popover (Radix), Dialog (Radix), Tooltip
│   │   └── lib/
│   │       ├── api.ts              # Typed client for every /api/* endpoint, auth calls + input sanitization
│   │       ├── query.ts            # URL <-> search-state serialization (+ tests/query.test.ts)
│   │       ├── router.tsx          # History-API router (/, /notice, /dispatch, /admin, /login) + deep links
│   │       ├── colors.ts           # TGPC palette + CATEGORY_COLORS (exempt from brand gate)
│   │       ├── dates.ts            # Shared MONTHS table + DD-Mon-YYYY parse/format helpers
│   │       ├── dispatchNames.ts    # Dispatch file-name validation shared with the worker
│   │       ├── exporters.ts        # PDF (jsPDF) + CSV export with formula-injection guard
│   │       ├── freshness.ts        # last-sync freshness helpers for the header stats module
│   │       ├── useStats.ts         # Shared /api/stats snapshot polled once for shell + search
│   │       ├── searchLimits.ts     # MAX_SEARCH_RESULTS cap + isTruncated() hint
│   │       └── types.ts            # Shared TS interfaces (public data contract)
│   ├── worker/                     # Site gate + /api/* backend: plain TypeScript, no framework
│   │   ├── index.ts                # Pages entry: default { fetch } -> site gate
│   │   ├── site.ts                 # Public/protected request split, /api/auth/*, shell serving
│   │   ├── router.ts               # Method/path table for the API endpoints
│   │   ├── env.ts                  # Worker bindings (AUTH_DB, ASSETS, DISPATCH) + envVal()
│   │   ├── http.ts                 # Ctx, request IP, cookie read/write, JSON + security headers
│   │   ├── routes/                 # One module per endpoint (search, refine, record, stats,
│   │   │                           # authConfig, health, dispatch, dispatchFile, notice,
│   │   │                           # noticeFile, photo, admin, adminContacts, adminLinks, usage)
│   │   └── lib/                    # Server-only helpers: siteAuth (Better Auth + D1 allowlist),
│   │       │                       # admin auth, rate limits, edge cache, admin links, contacts,
│   │       │                       # photo tokens, dispatch listing
│   │       ├── db/                 # PostgREST row -> public record mapping (+ schema types)
│   │       └── shared/             # Pure modules shared with the client (dates, record query)
│   ├── migrations/
│   │   ├── 0001_auth.sql           # D1 schema for Better Auth (user, session, account, verification, rateLimit)
│   │   └── README.md               # local/remote D1 apply commands
│   ├── public/
│   │   ├── favicon.svg, .ico, -192.png
│   │   ├── pdf.svg, notice.json, manifest.json, mode-init.js
│   │   ├── .well-known/strix-verify.txt
│   │   ├── _headers                # Security headers + CSP for Pages-served assets (the Worker sends its own)
│   │   └── _redirects              # SPA fallback (/* /index.html 200) for deep links
│   ├── tests/                      # Vitest client tests + tests/gate (deployed API contract)
│   ├── scripts/
│   │   ├── build-worker.mjs        # Bundles worker/index.ts -> dist/_worker.js + _routes.json
│   │   ├── check-colors.mjs        # Brand-color gate (0 offenders required)
│   │   └── check-budget.mjs        # Gzip ceilings for the built client (budget.json)
│   ├── playwright.config.ts        # Playwright: desktop + mobile (iPhone-SE), local dev server
│   ├── playwright.gate.config.ts   # Public gate contract against PROD_URL ?? tgpc.pages.dev
│   ├── wrangler.toml               # Pages config: dist/ output + R2 DISPATCH + D1 AUTH_DB bindings
│   ├── vite.config.ts              # React + Tailwind plugins, dev proxy for /api/*
│   └── budget.json                 # Client bundle ceilings (client assets only)
├── tests/                          # 306 tests, 17 files (all mocked — no real HTTP/Supabase)
│   ├── test_scraper.py             # 29: timeouts, WAF/blocked detection, table fallback, bad rows, detail parsing, legacy headers, missing tables, TLS verification + source-host rules
│   ├── test_manager_update.py      # 9: safety guard, dedup/sort/GITHUB_OUTPUT, deterministic ordering, source-unavailable, +3 sync return-value regressions
│   ├── test_manager_enrichment.py  # 3: enrichment save, registration mismatch, null serial_number regression
│   ├── test_manager_sync.py        # 18: every sync destination's fail-closed/success/failure contract
│   ├── test_manager_photos.py      # 11: photo upload/verify/retry pipeline, batch error isolation
│   ├── test_quota.py               # 8: quota reporter helpers + fail-closed paths
│   ├── test_inactive_sweep.py      # 19: JSONL parsing, checkpoint roundtrip, resume/partial runs
│   ├── test_cli.py                 # 42: subcommand dispatch, flags, WARP ownership, creds
│   ├── test_dispatch.py            # 18: dispatch-list naming, page parsing, upload verification
│   ├── test_enrich_actives.py      # 8: reactivation enrichment + upsert guards
│   ├── test_enrichment_no_details.py  # 11: listed-but-unserved reporting
│   ├── test_bugfix_regressions.py  # 19: restore/backup/release/force regressions
│   ├── test_security_audit_regressions.py  # 27: audit remediations (DG PII RLS posture, R2 publicity gate, email escaping, rclone temp paths)
│   ├── test_details_dg.py          # 56: DG caption/detail parsing, captcha handling, RLS/Storage posture
│   ├── test_merge_refresh.py       # 3: post-scrape merged-column refresh (fill/newer-wins/skip rules)
│   ├── test_run_status.py          # 20: run record, day-boundary predicate, alert payload/failure isolation
│   └── test_backfill_missing.py    # 5: blank-only backfill contract (never overwrites, never blanks)
└── (credentials stored in macOS Keychain, not files)
```

---

## Python Backend

### Dependency Graph

```
__main__.py ─── Manager ─── Config (utils.py)
                     ├── FileManager (tgpc/storage.py — load/save rph.json as JSON array)
                     ├── BackupManager (tgpc/storage.py — timestamped backups, cleanup after 30 days)
                     ├── Scraper (scraper.py)
                     │       ├── RateLimiter (adaptive delay 3-8s)
                     │       ├── PharmacistRecord dataclass
                     │       ├── extract_basic_records() — table parser via BeautifulSoup
                     │       └── extract_detailed_info() — per-record detail page parser
                     ├── tgpc/sync.py — Sync destinations (Manager methods delegate; bodies live here):
                     │       ├── sync_to_supabase() — upsert to rph table, update metadata.last_sync
                     │       ├── sync_to_supabase_storage() — upload rph.json to Supabase Storage
                     │       ├── sync_to_r2() — boto3/R2Client put-object to Cloudflare R2
                     │       ├── sync_to_gdrive() — rclone copyto Google Drive
                     │       ├── sync_to_release() — gh release upload rph.json
                     │       └── sync_to_email() — Resend API email with change details
                     └── tgpc/enrichment.py — Enrichment bodies:
                             ├── run_enrichment() — serial-range enrichment
                             ├── enrich_new_records() — auto-enrich records from the last update
                             └── process_records_sequential() — scrape → validate → photo → upsert

tgpc/dispatch.py — council dispatch-list PDFs → R2 `dispatch/`
        (standalone: DispatchSyncer + R2Client, no Manager)
```

### Entry Point: `tgpc/__main__.py`

```bash
python3 -m tgpc update              # Restore-if-missing → health check → backup → scrape → dedup → safety guard → save → sync to all destinations + email → enrich new records → refresh merged columns
python3 -m tgpc scrape              # update + sync + enrich + dispatch in ONE process (one WARP tunnel for the whole run)
python3 -m tgpc update --no-sync    # Scrape only, skip cloud sync
python3 -m tgpc update --force      # Override the 100-churn/1000-new safety caps
python3 -m tgpc sync                # Sync to all destinations
python3 -m tgpc dispatch            # Copy newly published council dispatch-list PDFs into R2 (--dry-run, --force, --limit)
python3 -m tgpc enrich              # Enrich records (photo, gender, status, validity) for pending records
python3 -m tgpc retry-photos        # Retry uploading failed photos from data/webp/ to R2
python3 -m tgpc quota               # Show free quota usage for all services
python3 -m tgpc fetch-dg --ids-file data/dg_ids.txt --captcha auto --sync-cloud  # DG contact capture (see DG_PIPELINE.md)
python3 -m tgpc validate-dg         # Offline validation pass over data/dg_contacts.jsonl
python3 -m tgpc creds {set,list,delete}  # Manage credentials in macOS Keychain
python3 -m tgpc.inactive_sweep {inactive,sweep}  # Detect inactive→active reactivations (resumable)
python3 -m tgpc.enrich_actives      # Parallel enrichment of reactivated records
```

For `update`/`sync`/`enrich`/`retry-photos`/`fetch-dg`, the CLI connects Cloudflare WARP for network routing (auto-disconnects via `atexit`) when `warp-cli` is available.

`load_credentials()` loads env vars first, then macOS Keychain (via `security`), then `~/.config/tgpc/creds.sh` / `tgpc-creds.sh` file fallback.

### `tgpc/utils.py` — Config & Exceptions

```python
class TGPCError(Exception):
    def __init__(self, message: str, original_error: Optional[Exception] = None)

class BlockedError(TGPCError):
    # Raised when the source serves a block/WAF page (200 + markers) —
    # recoverable as "source unavailable", distinct from parser bugs

@dataclass
class Config:
    base_url: str = "https://pharmacycouncil.telangana.gov.in"  # apex, not www. (C4: valid cert)
    connect_timeout: int = 20
    read_timeout: int = 180
    max_retries: int = 3
    proxy_url: Optional[str] = None        # from TGPC_PROXY_URL, HTTPS_PROXY, or HTTP_PROXY
    tls_cert_sha256: Optional[str] = None  # from TGPC_TLS_CERT_SHA256 — opt-in TGPC cert pin
    min_delay: float = 3.0                 # RateLimiter floor
    max_delay: float = 8.0                 # RateLimiter ceiling
    long_break_after: int = 100            # Requests before long break (not actively used in RateLimiter)
    long_break_duration: int = 60
    data_directory: str = "data"
    enrichment_directory: str = "data"     # Override via TGPC_ENRICHMENT_DIR
    user_agent: str = "Mozilla/5.0 ..."
```

Config is loaded via `Config.load()` classmethod (reads env vars for proxy and enrichment dir). It does NOT contain Supabase credentials — those are read from env vars at sync time.

### `tgpc/scraper.py` — Data Extraction

**PharmacistRecord** dataclass:
- Core fields: `registration_number`, `name`, `father_name`, `category`, `serial_number`
- Optional detail fields: `gender`, `validity_date`, `status`, `education` (list of dicts), `work_experience` (dict)
- `to_dict()` → strict 5-field dict (for `rph.json`)
- `to_detailed_dict()` → 10-field dict (for enrichment JSON files)

**RateLimiter:**
- Adaptive delay: starts at `min_delay` (3s), adjusts based on success/failure
- On success: `current_delay *= 0.9` (faster)
- On failure: `current_delay *= 1.5` (slower, capped at `max_delay` 8s)
- Jitter: `delay * random.uniform(0.8, 1.2)`

**Scraper:**
- Uses `requests.Session` with connection pooling (10 pools, 10 max)
- **TLS** — full verification everywhere: certificate **chain** *and* **hostname**. The source's certificate covers the apex name `pharmacycouncil.telangana.gov.in` but **not** `www.`, so `Config.base_url` points at the apex (override with `TGPC_BASE_URL`); both hosts serve the same endpoints — the bulk listing and detail pages are byte-identical once the per-session `jsessionid` is normalised, and the source returns the same response for an apex URL carrying a `www.` `Referer` — and the apex one is what makes strict hostname checking possible (CODE_REVIEW.md C4, resolved 2026-10). `TGPC_TLS_CERT_SHA256` optionally pins the exact peer certificate **in addition to** the hostname match — defence in depth against a compromised CA (audit F5/F10). Every other host (photo CDNs, R2) is verified by the default adapter.
- Applies `Config.proxy_url` (TGPC_PROXY_URL / HTTPS_PROXY / HTTP_PROXY) to the session; sends the single `Config.user_agent` header
- Two API endpoints (constructed from `config.base_url`):
  - `total`: `{base_url}/pharmacy/srchpharmacisttotal` — full listing table
  - `search`: `{base_url}/pharmacy/getsearchpharmacist` — detail search (POST with `registration_no`)
- `health_check(timeout=30)` → `bool` — hits total endpoint, checks for blocked indicators
- `_request(method, url)` → `requests.Response` — wrapped with `@tenacity.retry` (3 attempts, exponential backoff 2-10s), calls `rate_limiter.wait()` before each request, runs block detection (status, access denied, captcha, short response)
- `extract_basic_records()` → `List[PharmacistRecord]` — fetches total endpoint, finds `<table id="tablesorter-demo">` (fallback to any `<table>`), extracts rows with ≥5 cells (serial, reg_no, name, father, category)
- `extract_detailed_info(reg_no, img_dir)` → `Optional[PharmacistRecord]` — POSTs to search endpoint, parses detail page for: registration table (name, father, gender, category, status, validity), education table (qualification → category, university, college, years, HT No), work experience table (address, state, district, pin code), and photos (base64 data URI or URL download → saved to `img_dir`)
- **Photo SSRF guard** — a photo `src` may only point at a TGPC host (`_is_tgpc_host`: apex or `www.`), the scheme must be http(s), and no path may contain `..`. Redirects are followed manually (max 4 hops) with the **same checks re-applied at every hop** — `allow_redirects=True` would let a 302 move the fetch to any host after the initial same-host check.

### `tgpc/manager.py` — Orchestration facade (~730 lines)

The former 1,600-line god class was split into focused modules; `Manager`
delegates to them and re-exports their names so `from tgpc.manager import
Manager, R2Client, ...` and the `tgpc.manager.*` test patch targets keep
working.

- `tgpc/storage.py` — `R2Client` (boto3 wrapper), `FileManager`,
  `BackupManager`, `validate_rph_backup()`, `DataIntegrityError`
- `tgpc/sync.py` — bodies for every `sync_to_*` destination, `email_record_list()`,
  `delete_supabase_orphans()`; receive the `Manager` instance as first arg and
  build clients through `manager._make_supabase_client()` / `_make_r2_client()`
  factories so `tgpc.manager.create_client` / `tgpc.manager.R2Client` patches apply
- `tgpc/enrichment.py` — `run_enrichment()`, `enrich_new_records()`,
  `process_records_sequential()` on the same contract

Kept in `manager.py`: `__init__` (load_credentials → Config.load → managers →
Scraper), the client factories, update orchestration
(`run_daily_update`, `_restore_rph_from_backup`, `_write_update_outputs`,
source-unavailable classification), and the photo pipeline
(`upload_and_verify_photo`, `_upload_photo_to_r2`, `_verify_photo_on_r2`,
`retry_photos` — tests patch these `Manager` methods directly).

**`DataIntegrityError`** — raised when enrichment scraped data doesn't match the expected registration.

**`FileManager`** — handles local JSON storage:
- `save(records, filename)` → JSON array with `indent=2, ensure_ascii=False`
- `load(filename)` → deserializes `PharmacistRecord` list

**`BackupManager`** — timestamped backups (format: `rph_backup_YYYYMMDD_HHMMSS.json`), cleanup deletes files older than 30 days.

**Restore** (`Manager._restore_rph_from_backup`) — when the local `rph.json` is missing or below the minimum record count, backup candidates are tried **newest first**, each downloaded to a temp file. A candidate is only used once `validate_rph_backup` accepts it: a JSON list, at or above the record floor, with every row an object carrying a non-empty `registration_number`. So a corrupt newest upload falls through to an older good backup rather than aborting the whole update, and the local registry is never replaced by an unvalidated payload.

**`Manager.run_daily_update()`** — the core update workflow:
1. **Health check** → if blocked, writes `update_status=blocked` to GITHUB_OUTPUT, returns `"blocked"`
2. **Backup** existing `rph.json`
3. **Scrape** fresh data via `scraper.extract_basic_records()`
4. **Source unavailable check** — if scrape raises exception matching `_is_source_unavailable_error()` (timeouts, connection errors, 429/5xx), writes `source_unavailable`, preserves existing data, returns `"source_unavailable"`
5. **Empty check** — if no records returned, returns `"empty_scrape"`
6. **Safety guard** — if fresh count < 90% of existing, aborts with `"safety_abort"`
7. **Deduplicate** by registration number, sort by serial_number
8. **Calculate diffs** — new, removed, modified records with per-category stats
9. **Save** new data to `rph.json`, cleanup old backups
10. **Write `update_details.json`** with change details
11. **Write GITHUB_OUTPUT** for CI consumption
12. Returns `"updated"`

**`Manager.sync_to_supabase()`**:
- Reads `SUPABASE_URL`, `SUPABASE_SECRET_KEY` from env
- Creates Supabase client, batch upserts to `rph` table (1000/batch, `on_conflict="registration_number"`)
- Updates `metadata.last_sync` with a UTC ISO timestamp (the UI always renders
  it as IST)

**`Manager.sync_to_supabase_storage()`**:
- POSTs `rph.json` to `{url}/storage/v1/object/tgpc/rph.json` with `x-upsert: true`

**`Manager.sync_to_r2()`**:
- Reads `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
- Uploads `rph.json` via `R2Client` (boto3 `put_object` against `https://{account_id}.r2.cloudflarestorage.com`, bucket `tgpc`) — no `aws` CLI subprocess

**`Manager.sync_to_gdrive()`**:
- Reads `RCLONE_GDRIVE_CONFIG` (base64-encoded rclone config file)
- Writes to temp file, runs `rclone copyto rph.json gdrive:tgpc/rph.json`
- Cleans up temp config

**`Manager.sync_to_release()`**:
- Builds an AES-256 encrypted zip of `rph.json` in-process via `pyzipper` (password from `RELEASE_PASSWORD`, never on a process argv) and uploads it to GitHub Release tag `rphjson` via `gh`
- Creates release if it doesn't exist, updates title with record count
- Skips (returns True) when `RELEASE_PASSWORD` is unset

**`Manager.sync_to_email()`**:
- Reads `RESEND_API_KEY`, `NOTIFICATION_EMAIL` from env
- Reads `_last_update_details` (set by `run_daily_update()`)
- Builds HTML + plain text email with categorized change details (new/changed/removed by category)
- Sends via Resend API using `requests` (POST to `https://api.resend.com/emails`)
- Sends all new/changed/removed records (no item cap)

**`Manager.run_enrichment(start, stop)`**:
- Health check → queries Supabase `rph` table for records missing enrichment fields
- Load `rph.json`, filter pending records sorted by serial
- Optionally restrict to `start`/`stop` serial range
- Calls `_process_records_sequential()` → for each record: scrapes detail page, validates registration/name/father/category match (raises `DataIntegrityError` on mismatch), converts photo to WebP in `data/webp/`, uploads to R2 (`photos/{reg}.webp`) with size verification, deletes the local copy, then upserts all 10 fields directly to Supabase

**`Manager.enrich_new_records(force)`** — auto-enriches records newly discovered by the last update (skips already-enriched via a Supabase check; aborts above 1000 records without `--force`). A standalone `python3 -m tgpc enrich` (fresh process, no `_last_new_regs`) checks all of `rph.json` under the same 1000-record cap.
**`Manager.retry_photos()`** — retries R2 uploads for files left in `data/webp/` from a failed session.

### `tgpc/inactive_sweep.py` + `tgpc/enrich_actives.py` — reactivation pipeline
- `inactive` (phase 1): pull `status='Inactive'` rows from Supabase, join with `rph.json` identity fields → `data/inactive_records.jsonl`
- `sweep` (phase 2): re-scrape each record in batches of 1000, appending now-`Active` ones to `data/now_active_from_inactive.jsonl`; checkpoint file makes the run resumable; `--workers N` parallelizes with per-worker Scrapers
- `enrich_actives.py`: parallel enrichment + Supabase upsert of the reactivated records (same integrity guard and photo contract as `_process_records_sequential`)

### `tgpc/progress.py` — output plumbing
- `ProgressBar` — animated single-line bar on a TTY (background spinner thread, survives `sleep`/`subprocess`); discrete lines every N updates + heartbeats otherwise (CI-friendly)
- `Phase` — `[N/M] label` headers with `— done`/`— FAILED` footers; `heartbeat()` — indeterminate progress for single-shot operations
- `step()` — granular sub-steps routed to the active bar; `BarHandler` — logging to stderr that clears/redraws the bar so log lines never corrupt it

### `tgpc/merge_refresh.py` — post-scrape merged-column refresh
- Runs as Phase 4/4 of `python3 -m tgpc update`. Recomputes three dashboard
  backfills on `public.rph` from the live tables: `date_of_registration`,
  `home_state`, and `validity_date` (newer-wins, DD-MM-YYYY → DD-Mon-YYYY).
- Idempotent by construction: it recomputes from scratch every run and only
  writes rows that still need it, so a typical run writes zero rows.
- Writes with individual `UPDATE`s, never an upsert — an upsert would INSERT
  a row without a name and hit the `name` not-null constraint (`3d6483f`).
- Deliberately warn-and-continue: a refresh hiccup must never fail a scrape.
  Missing credentials fail closed with an `error` stat instead of raising.

### `tgpc/dispatch.py` — council dispatch lists into R2
- The council publishes one PDF per dispatch date at
  `/site/dispatchListOfRegCert`; the portal only serves what is in the bucket,
  so a published list is invisible until the PDF is copied under `dispatch/`.
- `python3 -m tgpc dispatch` fetches that page, normalises every published name
  to the portal's `DLDDMMYYYY[suffix].pdf` form (the download route rejects
  anything else, so a file stored as `Dispatch list 16-10-2026.pdf` would never
  be listed), uploads **only** files the bucket is missing, and verifies each
  object's stored size before reporting success. `--force` re-uploads
  everything, `--limit N` caps a run, `--dry-run` lists the work without
  touching R2.
- Files in the bucket that the council no longer links are left alone, never
  deleted — the portal may still have served them. 13 were in that state on
  2026-11-02, including the newest-on-source `DL14072026.pdf`.
- A council link that 404s does not fail the run (7 of 241 on 2026-11-02:
  17-06-2019, 11-07-2021, 25-06-2023, 27-06-2023, 10-07-2023, 18-07-2023,
  07-10-2026). Retrying cannot fix their server. It is reported separately as
  `N unavailable at source (404)` in the run summary and in one INFO line with
  the affected names, so `12 missing, 5 uploaded, 0 failed` can never read as
  seven lost uploads. Every other failure exits 1.
- The listing is read from the R2 binding by the `/api/dispatch` Worker route
  (`react-ui/worker/routes/dispatch.ts`) and rendered by the React page; there
  is no generated fallback block to maintain. The route edge-caches the fresh
  listing for 300s and keeps a 7-day last-known snapshot: when a later bucket
  walk fails it answers that snapshot with `stale: true` on every row (never
  cached as fresh), and with no snapshot it answers 502 — or 503 when the
  binding is missing — instead of an empty list.
- **The module does nothing else.** It does not mirror to Drive, does not keep a
  local archive, and does not run a parity audit: R2 is the serving copy and
  object storage is durable, so a second copy was extra moving parts without a
  user-visible benefit (the `--backup`/`--verify` layer was removed 2026-11-04).
  `data/dispatch/` exists only as scratch space for the download-upload-verify
  cycle; each file is deleted after its upload is confirmed.
- Seven council links 404 at source and predate any capture (`DL17062019`,
  `DL11072021`, `DL25062023`, `DL27062023`, `DL10072023`, `DL18072023`,
  `DL07102026`); they are not recoverable from the live server, Wayback, Common
  Crawl, Drive or git history. Each new list is captured on the first run after
  publication rather than at some later date.

### `tgpc/quota.py` — quota report
- `python3 -m tgpc quota` prints free-tier usage for Supabase (DB size, storage, API requests), Cloudflare R2 (storage, objects, Class A/B ops via GraphQL), Resend (daily/monthly quota headers), and Google Drive (`rclone about`)
- Each `check_*` fails closed with a `Missing … credentials` message rather than raising

### Dependencies (`pyproject.toml`)

```toml
dependencies = [
    "requests>=2.32.3",
    "beautifulsoup4>=4.12.3",
    "tenacity>=8.2.3",        # @retry decorator in scraper._request
    "supabase>=2.28.0",       # create_client for sync_to_supabase
    "boto3>=1.28.0",         # R2Client S3 wrapper (sync + photo upload)
    "Pillow>=12.3.0",         # EXIF/alpha flattening + WebP conversion in enrichment
    "pytesseract>=0.3.13",    # DG captcha OCR (solve_captcha)
    "pyzipper>=0.4.0",        # AES-256 release archive in sync_to_release
]
```

Deps are floor-pinned (min versions, not exact) in `pyproject.toml`, and
`uv.lock` pins the full resolved graph (51 packages) for a reproducible local
install — regenerate with `uv lock`, install with `uv sync`. CI deliberately
does **not** install from the lock: plain `pip install -e .` resolves the
floors, so the minimum versions the project declares are the ones actually
tested, and a `uv lock --check` step keeps the lock from drifting out of sync
with `pyproject.toml` instead. `requires-python` is `>=3.10` (3.9 is EOL and
Pillow requires 3.10).
CVE patching is handled by manual bumps (e.g. commit 51ad6c6) plus the
`pip-audit` / `npm audit --audit-level=high` gates in CI.

### Supabase Schema

```sql
CREATE TABLE rph (
  registration_number TEXT PRIMARY KEY,
  name TEXT,
  father_name TEXT,
  category TEXT,
  serial_number INTEGER,
  -- enrichment columns (written by the enrichment pipeline):
  gender TEXT,
  validity_date TEXT,          -- 'DD-Mon-YYYY' as scraped
  status TEXT,                 -- 'Active' | 'Inactive' | …
  education JSONB,             -- [{Category, Board/University, College Name, College Address, From, To, HT No}]
  work_experience JSONB,       -- {Address, State, District, Pin code}
  photo_url TEXT,              -- R2 public URL, only set after a verified upload
  -- merged columns (written by tgpc/merge_refresh.py from rph_dg_contacts):
  date_of_registration TEXT,   -- verbatim DD-MM-YYYY
  renewal_validity TEXT,       -- verbatim DD-MM-YYYY (own value wins over the DG table)
  home_state TEXT              -- uppercased state
);

-- DG contact details live in a SEPARATE table (never new columns on rph,
-- so DG writes cannot touch base rows; migration: tgpc/dg_migration.sql):
-- CREATE TABLE rph_dg_contacts (
--   registration_number TEXT PRIMARY KEY,  -- 1:1 with rph, no FK (DG must not block rph deletes)
--   serial_number INTEGER,                 -- tracker from rph (human-friendly ordering; migrated from TEXT 2026-10, see tgpc/dg_serial_int_migration.sql)
--   dob TEXT, date_of_registration TEXT, renewal_validity TEXT,  -- verbatim DD-MM-YYYY
--   home_address TEXT, home_state TEXT,
--   work_study_address TEXT, work_study_state TEXT,
--   mobile_no TEXT, email_id TEXT, dg_fetched_at TIMESTAMPTZ
-- );  -- service_role only: captcha-gated PII, deliberately NOT anon-readable

CREATE TABLE metadata (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- RPC functions (created via Supabase dashboard):
-- get_rph_stats() → { total: int, active: int, inactive: int, categories: { BPharm: int, DPharm: int, MPharm: int, PharmD: int, QC: int, QP: int } }
-- search_pharmacists(q text, lim int) → ranked rows via ts_rank + similarity
```

RLS is enabled on `rph` and `metadata`, and (since 2026-10-21) the
`anon`/`authenticated` roles hold **no table grants at all** on either table —
not even SELECT. The publishable key cannot read or write them. That matters
because `rph` carries DG PII columns (`dob`, `mobile_no`, `email_id`,
`home_address`). The schema, policies and RPC functions now live in version
control under `supabase/migrations/`; `20260101000003_security_hardening.sql`
revoked the leftover write grants and is applied. Do not re-grant SELECT as
"defence in depth": every browser read goes through the service-role proxies.

> **Note (2026-10):** the browser no longer holds the anon key. The "Layer 2" refactor moved every data read behind a rate-limited server proxy (`/api/search`, `/api/refine`, `/api/record`, `/api/stats`) that queries with the **service** key server-side. the browser Supabase client was deleted (the Worker does the same job from `react-ui/worker/`) and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` is no longer read by the app. The anon `SELECT` policies were revoked for the same reason; there is no browser-side fallback path to preserve.

`rph_dg_contacts` is the deliberate exception. It holds captcha-gated PII (mobile, email, home address) that TGPC gates behind a captcha on `getdetailsdg`, so it carries no anon grant at all — the publishable key cannot read it, and the enrichment pipeline is its only consumer (service role). See `tgpc/dg_migration.sql`.

**RLS verification (do this in the Supabase dashboard → SQL Editor):**

The anon key is not used by the deployed app. Confirm the current posture:
RLS on, and zero grants for browser-reachable roles on all three tables.
Do **not** create `anon select ...` policies — that would expose the DG PII
columns on `rph` if the publishable key is ever reintroduced.

```sql
-- Expect rowsecurity = true for each table.
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('rph', 'metadata', 'rph_dg_contacts');

-- Expect ZERO rows: no SELECT/INSERT/UPDATE/DELETE/TRUNCATE for anon or
-- authenticated. postgres and service_role keep their grants.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('rph', 'metadata', 'rph_dg_contacts')
  and grantee in ('anon', 'authenticated');
```

The service-role key (used server-side / by the Python pipeline) bypasses RLS, so
writes continue to work via `sync_to_supabase()`.

`rph_dg_contacts` needs the **opposite** check — captcha-gated PII must be
readable by nobody but the service role:

```sql
-- Expect rowsecurity = true …
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename = 'rph_dg_contacts';

-- …and zero policies. A leftover `anon select … USING (true)` is the flaw.
select polname, pg_get_expr(polqual, polrelid) from pg_policy
join pg_class on pg_class.oid = polrelid
join pg_namespace on pg_namespace.oid = relnamespace
where nspname = 'public' and relname = 'rph_dg_contacts';

-- …and no privilege for the roles a browser or signed-in user gets.
-- Expect `permission denied for table rph_dg_contacts`, not a row.
set role anon;
select mobile_no from public.rph_dg_contacts limit 1;
reset role;
```

**✅ Verified state (2026-10-21, supersedes 2026-09-01):** RLS is enabled on
`rph`, `metadata` and `rph_dg_contacts`. The deployed app never uses the anon
key (Layer 2), so the policies are defence in depth rather than the active path.
Re-querying the live database corrected two earlier assumptions:

- **`anon` has no SELECT grant on `rph`** (0 column privileges) — the table is
  not readable with the publishable key, despite the permissive SELECT policy.
- **`rph` carries PII columns** (`dob`, `mobile_no`, `email_id`, `home_address`;
  ~36k non-empty each). Together with the permissive policy that is one
  `GRANT SELECT` away from a leak, and `anon`/`authenticated` additionally held
  INSERT/UPDATE/DELETE/TRUNCATE grants (RLS blocks row writes; TRUNCATE is not
  RLS-protected). `supabase/migrations/20260101000003_security_hardening.sql`
  revokes them; applied and verified 2026-10-21 (see below).
- The duplicate policies (five on `metadata`, two on `rph`) are normalised in
  `supabase/migrations/20260101000001_rls.sql`.

`rph_dg_contacts` is intentionally outside that count: it has RLS enabled with
**no** policies and no anon grant, because the registry's contact columns are
captcha-gated at the source.

### Data File Formats

**`rph.json`** — standard JSON array:
```json
[
  {"registration_number": "TG12345", "name": "...", "father_name": "...", "category": "BPharm", "serial_number": 12345},
  ...
]
```

**`update_details.json`** — written by `run_daily_update()`:
```json
{
  "new_details": ["TG12345 - Name (BPharm)", ...],
  "modified_details": ["TG12346 - Other Name (DPharm)", ...],
  "removed_details": [],
  "new_cat_stats": {"BPharm": 5, "DPharm": 2},
  "rem_cat_stats": {},
  "mod_cat_stats": {"BPharm": 1},
  "total_records": 87500
}
```

**Sweep JSONLs** — `data/inactive_records.jsonl` (phase 1: one identity-fields object per line) and `data/now_active_from_inactive.jsonl` (phase 2: now-Active records with gender/validity/status). `data/inactive_sweep_checkpoint.json` records completed batch indices for resumability.

**`no_details_at_source.json`** — written by every enrichment run (`report_no_details`): the registrations the council *lists* but serves no detail page for, so they can never be enriched. Overwritten each run so two copies can be diffed.
```json
{
  "ts": "2026-11-12T08:19:56Z",
  "count": 1,
  "candidates": 1200,
  "registrations": ["TG082335"]
}
```
One such row is normal — a withdrawn or never-completed registration lingering in the summary listing — and the portal shows it as status "Unknown" rather than "Inactive" (`get_rph_stats` keeps a separate `unknown` bucket). More than 5 in a run, or more than 0.5% of a run of 200+, means the listing and the detail backend have diverged: that logs an alert through `run_status.send_alert` (a warning, not a failed run).

### Environment Variables

| Variable | Used By | Purpose |
|---|---|---|
| `SUPABASE_URL` | `sync_to_supabase()`, quota, CI | Supabase project URL |
| `SUPABASE_SECRET_KEY` | `sync_to_supabase()`, CI | Service role key (NOT the anon key) |
| `SUPABASE_PAT` | `quota` | Supabase account-level PAT for the quota report (also the `/api/usage` endpoint) |
| `CLOUDFLARE_ACCOUNT_ID` | `sync_to_r2()`, quota, CI | R2 endpoint account ID |
| `CLOUDFLARE_API_TOKEN` | `quota` | Cloudflare API token for R2 usage queries (quota only — not R2 data sync) |
| `R2_ACCESS_KEY_ID` | `sync_to_r2()`, CI | R2 S3-compatible access key |
| `R2_SECRET_ACCESS_KEY` | `sync_to_r2()`, CI | R2 S3-compatible secret key |
| `RCLONE_GDRIVE_CONFIG` | `sync_to_gdrive()`, CI | Base64-encoded rclone Google Drive config |
| `RESEND_API_KEY` | `sync_to_email()`, CI | Resend.com API key |
| `NOTIFICATION_EMAIL` | `sync_to_email()`, CI | Email recipient for sync report |
| `RELEASE_PASSWORD` | `sync_to_release()`, CI | Password for the AES-256 encrypted release zip |
| `TGPC_PROXY_URL` | `Config.load()` | Optional outbound proxy for scraping |
| `TGPC_BASE_URL` | `Config.load()` | Override the source base URL. Default is the **apex** host `https://pharmacycouncil.telangana.gov.in` — its certificate covers that name, which is what allows strict TLS hostname verification (the `www.` variant's cert does not). |
| `TGPC_TLS_CERT_SHA256` | `Config.load()` | Optional SHA-256 fingerprint pin for the TGPC host certificate (hex, colons allowed). Unset = normal chain + hostname verification; set = the fingerprint is enforced in addition to the hostname match (audit F5/F10) |
| `TGPC_ENRICHMENT_DIR` | `Config.load()` | Override enrichment working directory |
| `TGPC_R2_PUBLIC_BASE` | `Config.load()` | R2 public bucket base URL (default: the `pub-…r2.dev` host) |
| `TGPC_R2_DG_BUCKET` | `details_dg.push_file_to_r2()` | **Private** bucket for DG PII artifacts. Unset (or set to the public bucket) = pushes refuse; never falls back to the public bucket |
| `TGPC_DG_WORKERS` | `fetch-dg` | DG fetch pool size (default 4, max 16) |
| `TGPC_DG_RETRY_TERMINAL` | `scripts/dg_local.sh` | Whether the local run re-attempts terminal DG failures |

### Frontend env vars

The Worker reads everything from the `env` object Cloudflare passes to
`fetch(request, env, context)` — plain strings, plus live objects for bindings
like the `DISPATCH` R2 bucket, `AUTH_DB` D1 database and `ASSETS` static
assets. `envVal()` in `react-ui/worker/env.ts` returns the first non-empty
string among the names it is given and `null` otherwise, so every consumer can
fail closed on a missing value; `dispatchBucket()` does the same null-safety
for the bucket. The client reads **no** env at all: it calls same-origin
`/api/*` and nothing is baked in at build time.

| Variable | Scope | Purpose |
|---|---|---|
| `SUPABASE_URL` | private | Supabase project URL (service-side reads and the health probe) |
| `SUPABASE_SECRET_KEY` | private | Service-role access for the data routes and the shared rate-limit counter |
| `SUPABASE_PAT` | private | Account PAT for `/api/usage` and the admin contacts join |
| `ADMIN_SECRET` (preferred) / `QUOTA_SECRET` | private | Signs the admin session cookie; absent = nobody is authorized |
| `ADMIN_LINK_PHARMACIST_URL` / `ADMIN_LINK_EMAIL_VERIFY_URL` | private | The two credential-bearing admin links (no token fallbacks exist in code) |
| `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN` | private | R2 usage queries for the quota report |
| `BETTER_AUTH_SECRET` (32+ chars) | private | Better Auth cookie/token signing secret; absent = portal auth disabled (fail closed) |
| `BETTER_AUTH_URL` | private/optional | Canonical portal origin for Better Auth; defaults to request origin in local/preview |
| `AUTH_ALLOWED_EMAILS` | private | Comma/space allowlist of exact addresses or `@domain` / `*@domain`; empty = nobody |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | private/optional | Enables Google OAuth on the login page when both are set |
| `DISPATCH` (binding) | private | R2 bucket for dispatch PDFs, notice files and photos (`react-ui/wrangler.toml`) |
| `AUTH_DB` (binding) | private | D1 database `tgpc-auth` for Better Auth sessions/accounts/rate limits (`react-ui/wrangler.toml`) |
| `ASSETS` (binding) | runtime | Pages static assets, used by the gate to serve the SPA shell for gated pages |

`PUBLIC_SUPABASE_PUBLISHABLE_KEY` is no longer read by the app — the browser
holds no database key at all. It was removed from the Pages project on
2026-10-22 (kept implied nowhere, so it cannot come back by accident).
`@supabase/supabase-js` was dropped with the framework: `/api/health` now does
two plain PostgREST fetches.

CI defines **no** placeholders for any of these. The build needs none of them
(they resolve per request from the Pages project), and supplying placeholders
would let CI pass while a preview build fails on missing configuration. Local
runs use `react-ui/.dev.vars` (gitignored) with `npx wrangler pages dev dist`.

---

## Frontend (React + Worker — Production)

React 19 + Tailwind CSS v4 + TypeScript, built by Vite into `react-ui/dist`.
The same Pages project runs the Worker bundled from `react-ui/worker/` into
`dist/_worker.js`. `dist/_routes.json` includes `/*` but excludes static
assets (`/assets/*`, `/fonts/*`, favicons, `/manifest.json`, `/mode-init.js`,
`/notice.json`, `/pdf.svg`, `/robots.txt`), so asset traffic still bypasses
the Worker while every page and API request passes through the portal gate in
`worker/site.ts`.

### Stack

| Layer | Technology |
|---|---|
| Framework | React 19 + Vite 8 (client-side only; no SSR) |
| Styling | Tailwind CSS v4 (`--t-*` tokens in `src/app.css`) |
| Routing | History API router in `src/lib/router.tsx` (`/`, `/notice`, `/dispatch`, `/admin`, `/login`) |
| API | Worker (`worker/`) — `dist/_worker.js` via Rolldown; site gate + `/api/*` |
| Portal auth | Better Auth 1.7 (MIT) in `worker/lib/siteAuth.ts`, D1 binding `AUTH_DB`, email/password + optional Google, email allowlist |
| Database | Supabase via the Worker (service key server-side; RLS read-only for anon) |
| Files | Cloudflare R2 through the `DISPATCH` binding (dispatch PDFs, notice files, photos) |
| Hosting | Cloudflare Pages (root `react-ui/`, output `dist/`) |

The shell is static, but gated deep links are served by the Worker (`ASSETS`
binding fetches `/index.html` after the session check). The route is resolved
in the browser — query state is in the URL, so a reload or shared link restores
the same result set. Unauthenticated page requests redirect to
`/login?next=<path>`; unauthenticated protected APIs return 401 JSON.

### Routes

| Path | Access | Description |
|---|---|---|
| `/login` | public | Better Auth sign-in/up form; email/password + optional Google; shows config warning when unconfigured |
| `/notice` | public | Notices table with year tabs, search, link badges; circular files stay shareable |
| `/dispatch` | public | Dispatch PDF grid with year tabs and search; listing and direct PDFs stay shareable |
| `/` | portal session | Search: table (desktop) / cards (mobile), filter chips, result refiners (RPC/name/father/gender/status/valid-till), PDF/CSV export |
| `/admin` | portal session + admin cookie | Operator console (USAGE + INTERNAL LINKS + CONTACTS tabs); the shell renders the login form and every payload comes from session-gated endpoints |
| `/api/auth/*` | public | Better Auth handler: sign-in/up/out, session, optional Google OAuth callback |
| `/api/auth-config` | public | Capability flags for `/login` (`configured`, `googleEnabled`, `signUpEnabled`); no secrets/user data |
| `/api/admin` | portal + admin | POST login (rate-limited, constant-time compare) issues an HttpOnly signed-cookie session; DELETE logs out |
| `/api/admin/contacts` | GET `?reg=` — session-gated DG contact lookup; PII never public |
| `/api/admin/links` | GET — session-gated internal link groups (credential-bearing URLs come from the Worker env, server-side only) |
| `/api/usage` | Portal session or `x-quota-secret` machine header; service quota report; fails closed without `ADMIN_SECRET`/`QUOTA_SECRET`; accepts admin cookie too |
| `/api/dispatch` | **Public:** dispatch PDF listing from the R2 binding (name, size, year); edge-cached 300s; a listing failure serves the last-known snapshot (`stale: true`), else 502/503 |
| `/api/dispatch/[name]` | **Public direct link** (GET/HEAD): streams a dispatch PDF from R2 (strict `DL…pdf` name validation) under the same per-IP budget as the listing. Bytes are served **untouched** — rewriting `/Title` in place changes the file length without rebuilding the PDF xref table and corrupts downloads for strict readers; `Content-Disposition: inline; filename=…` gives the tab a sane title instead |
| `/api/search` | Portal session required: ranked search proxy → `search_pharmacists` RPC; `lim` clamped to 1..200 server-side; rate-limited per IP (40/min, shared counter) |
| `/api/refine` | Portal session required: refined-search proxy; allowlisted enums + sanitized text, one capped PostgREST query; rate-limited per IP (40/min, shared counter) |
| `/api/record` | Portal session required: single-record proxy (ten safe columns); rate-limited per IP (60/min, shared counter) |
| `/api/photo/[registration_number]` | Portal session required: rate-limited photo proxy (edge-cached 24h; misses throttled 30/min and 120/hour per IP, shared counter). The portal never exposes the underlying R2 URL, so the bucket cannot be walked by registration number |
| `/api/stats` | **Public:** stats + last-sync payload (service key server-side) so the header stats stay visible on public archive pages; polled every 60s, not realtime; edge-cached 120s |
| `/api/health` | Portal session required: connectivity + staleness health check (Supabase latency, last_sync freshness; 503 when down); rate-limited per IP (30/min on the shared tier — each call costs two PostgREST queries) |
| `/api/notice` | **Public:** JSON — notice data from `public/notice.json` (edge-cached 5 minutes) |
| `/api/notice-file/[name]` | **Public direct link:** proxied notice PDF/image (binding-backed; bucket can be private). Rate-limited per IP (60/min, shared counter) |

Server-only code lives under `react-ui/worker/` and is physically separate from
`src/`: the client bundle's entry graph never reaches it, so a credential path
cannot be pulled into the browser by an accidental import.

There is deliberately **no public profile route**. Records open in the search
page's drawer; `/rph/<reg>` and the former `/sitemap.xml` / `/sitemap/[n].xml`
routes were removed after a crawler mirrored all 78k profile URLs in one sweep
and consumed 79% of the free daily Functions quota. Those unknown paths now
redirect to `/login` without a session (and fall back to the registry with
one); `robots.txt` disallows them as well.

### Data access (Layer 2)

The browser holds **no database key**. Every data read goes through a
rate-limited Worker route that queries Supabase with the **service** key
server-side, so the anon/publishable key is never shipped to the client:

| Browser call | Route | Upstream |
|---|---|---|
| `searchRecords()` | `/api/search?q=&lim=` | `search_pharmacists` RPC |
| `searchWithRefiners()` | `/api/refine?...` | one capped PostgREST query |
| `getRecord()` | `/api/record?reg=` | one row, ten allowlisted columns |
| `getStats()` / `getLastSync()` | `/api/stats` | stats RPC + `metadata.last_sync` |

Each route re-validates its input server-side (the client's `validateQuery()`
is a UX nicety, not the security boundary) and clamps the row ceiling to a
fixed literal, so no caller — browser or direct — can exceed it.

Browser calls also distinguish a **transport failure** from an **empty
answer**: `getRecord()` returns a tagged `RecordLookup`
(`ok | invalid | not-found | rate-limited | unavailable`) and both search
calls return `{ kind: 'ok', records } | ApiFailure`. The notices and dispatch
fetches use the same tagged shape (`{ kind: 'ok', notices | files } |
ApiFailure`), so a 429/5xx shows an unavailable block with a retry instead of
"No notices" / "No files". The UI can therefore say
"No record found" only when the server actually answered 404, and shows a
retry block instead of "No results" when the request itself failed —
`tests/api.test.ts` pins every status mapping (404/400/429 + `Retry-After`/
5xx/throw).

### Key Features

- **Shell** — sticky translucent header (vector brand mark · nav tabs · live status pill · theme toggle), in-flow page footer with disclaimer/copyright, and a centred hero with a command-bar search field (`/` focuses it). The registry overview lives on the Search page and collapses to a summary bar once results are shown
- **Registry overview** — featured total, active/inactive progress cards, last-sync card and a proportional category bar with a clickable legend, all fed by the Supabase stats RPC via `/api/stats` and polled once for the shell + search page. `/api/stats` is also edge-cached for 120 s (one pair of Postgres reads per PoP per window, however many tabs are open) — the limiter still runs before the cache, so a HIT costs the caller one unit of its per-IP budget
- **Freshness** — stats + last-sync polled every 60s from `/api/stats` instead of a Supabase Realtime channel (the channel needed the anon database key the browser no longer holds)
- **Search** — server-side search through `/api/search` (min 3 chars, debounced 300ms) → `search_pharmacists` RPC (capped at `MAX_SEARCH_RESULTS` — 200 rows per query), ranked by prefix priority then numeric. Result refiners and category chips (RPC/name/father/gender/category/status/valid-till) go through `/api/refine`, which re-validates every filter server-side and returns one capped, allowlisted result set; results render in a sticky-header table (desktop) or card list (mobile) with `content-visibility: auto` on rows, with sortable headers (RPC / name / category / valid-till / status, `aria-sort`-tracked) that fall back to the server's relevance rank. When a result set comes back full, the header says so and asks for a narrower query — `isTruncated()` in `src/lib/searchLimits.ts` drives that hint, and the shared limit module fails if any query path drops its limit or asks for more than the cap
- **Shareable state** — the search query, refiners and sort order are mirrored to the URL (`src/lib/query.ts`), so a link, a refresh and back/forward all restore the same result set
- **Export** — PDF via jsPDF + jspdf-autotable; CSV via Blob download with formula-injection guard

The 200-row ceiling is enforced in **two** places: the client cap in `searchLimits.ts` and a server-side clamp in each route (`lim` → 1..200 in `/api/search`, a fixed `HARD_LIMIT` in `/api/refine`). The server clamp is the real boundary — a caller invoking the endpoint directly cannot exceed it. Keep the RPC's own `lim := least(greatest(lim, 1), 200)` clamp and Supabase's API **Max Rows** setting as the backstop. The RPC clamp is version-controlled in `supabase/migrations/20260101000002_rpc.sql` (applied to production 2026-10-21); Supabase's API **Max Rows** setting remains a backstop and lives in the dashboard.
- **Security headers** — `react-ui/public/_headers` covers the static shell and assets, and `SECURITY_HEADERS` in `worker/http.ts` applies the same set to every API response. Pages does **not** apply `_headers` to advanced-mode Worker responses, so the duplicate is required, not belt-and-braces (`worker/router.test.ts` pins it):
  - **CSP** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:` — no nonce is needed because the build emits no inline script (the theme bootstrap is `public/mode-init.js`, an external same-origin file), and there is no third-party origin at all
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`
  - `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Resource-Policy: same-origin` (cross-origin isolation)
- **Gated portal, public notices/dispatch archive** — `worker/site.ts` gates every page and protected API behind a verified, allowlisted Better Auth session: unauthenticated pages 302 to `/login?next=…`, APIs return `401 {error:"Unauthorized"}`. Public exceptions are `/login`, `/notice`, `/dispatch`, `/api/notice`, `/api/dispatch`, `/api/stats`, `/api/notice-file/*`, `/api/dispatch/<file>` direct PDFs and Better Auth's `/api/auth/*`; static assets bypass the Worker via `_routes.json`. On public archive pages the header shows only public nav items (Notices, Dispatch List, Sign in) and static category stat chips; Search and its category links appear only after sign-in. The old admin secret gate (`/api/admin`, `/api/admin/*`, `/api/usage`) remains as a second layer (admin cookie or `x-quota-secret`; 403 without it) — pinned by `worker/routes/adminLinks.test.ts`, `worker/site.test.ts` and the deployed gate contract in `tests/gate/`. There is no public profile surface; records open in the search page's drawer
- **Profile data** — `/api/record` reads Supabase with the service key in-process (`worker/lib/records.ts`); the drawer calls `/api/record?reg=` and there is no profile page to cache
- **Photos** — served only through `/api/photo/<reg>` (edge-cached 24h). The R2 URL is never exposed, misses are throttled per IP (30/min and 120/hour, shared counter), and cached views bypass both the throttle and the R2 fetch. The route reads the bucket through the `DISPATCH` binding, so the bucket can be made private in the Cloudflare dashboard without breaking the portal
- **Notices** — PDFs/images served only through `/api/notice-file/<name>` (binding-backed, rate-limited 60/min). `notice.json` points at the proxy, not the bucket. The bucket can be made private
- **Portal auth** — Better Auth 1.7 (MIT) with D1 backing. Sessions are HttpOnly `SameSite=Lax` cookies (Secure on HTTPS) checked on every protected request; `AUTH_ALLOWED_EMAILS` is enforced at account creation/linking and rechecked on every session lookup, so removing an address revokes live sessions. Password hashing, session rotation and DB-backed auth rate limits come from Better Auth; secrets/bindings are fail-closed.
- **Admin auth** — HMAC-SHA256 signed, expiring session cookie (`HttpOnly`/`SameSite=Strict: 8h TTL, `Secure` when the request is HTTPS); login uses constant-time comparison + a fixed 250ms delay on every attempt (timing side-channel + brute-force throttling). Rate limiting is **two-tier** (`worker/lib/rateLimit.ts`, env wrapper `rateLimitShared.ts`): a per-isolate window that costs no I/O, plus a shared fixed-window counter in Postgres (`bump_rate_limit` RPC, table `rate_limit`, buckets are SHA-256 hashes so it is not an address log). Credential paths consult the shared counter on **every** attempt — measured 2026-10-21, twelve sequential login attempts spread over isolates produced zero local blocks, so the per-isolate window alone is effectively no protection here. High-frequency read paths consult it only after a local budget is spent, so ordinary search traffic performs no SQL. Endpoints that do real work per request (`/api/health`, `/api/dispatch`, `/api/dispatch/[name]`) use `rateLimitedStrict`, which enforces an explicit budget on the shared counter on **every** call — the per-isolate window is useless against a scraper that never repeats a request inside one isolate (measured 2026-10-22: 130 sequential requests to one endpoint all returned 200). A shared-counter error falls back to the local verdict rather than failing the request. The local map is capped at 5,000 keys. The edge half is **not attachable to this deployment**: the account owns no zones and `tgpc.pages.dev` is Cloudflare-owned, so a Cloudflare Rate Limiting rule needs a custom domain on an owned zone first
- **Bindings arrive on `env` (F13)** — Pages passes `fetch(request, env, context)`, and the `DISPATCH` binding is a live object on that env, not serialised config. `envVal()` and `dispatchBucket()` (`worker/env.ts`) read it directly and return `null` when absent, so a binding-less deployment still starts, and every consumer degrades to a deliberate 503 rather than an unhandled throw
- **Admin contacts lookup** — `/api/admin/contacts?reg=` returns base record + DG contact details only to a valid session (same cookie + rate limit); single SQL join via the management API (account PAT), reg allowlisted before interpolation, PII excluded from logs (reg-number audit line only); the `/admin` CONTACTS tab renders it, never cached (`no-store`)
- **Responsive** — one component tree, CSS toggles between table and cards at 768px
- **Connection status** — status pill (Busy/Live/Offline) with live clock
- **Design** — slate + emerald token system with TGPC green brand accent, self-hosted Inter / Inter Tight / Geist Mono variable fonts, machine-enforced by `npm run check:colors` and documented in `react-ui/BrandColors.md` + `DESIGN.md` §3.1

---

## CI/CD

### GitHub Actions: `.github/workflows/rphsync.yml`

**Trigger:** `workflow_dispatch` (manual). Input: `force_sync` (boolean, default false).

**Single job `rphsync`** with these steps:

1. **Checkout** repository
2. **Install Python deps** (`pip install -e .` + `supabase`)
3. **Setup Cloudflare WARP** — install, register, connect (outbound routing for scraping/sync)
4. **Create data directory** (`mkdir -p data/backups`)
5. **Restore artifact** — `gh run download` artifact `rph-data` if `data/rph.json` doesn't exist locally
6. **Run the pipeline** — `python3 -m tgpc scrape` (update + sync + enrich + dispatch in one process, so the WARP tunnel spans the whole run); when `force_sync` is true and local data exists, runs `python3 -m tgpc sync` then `python3 -m tgpc dispatch` instead. All cloud syncs happen inside the CLI (delta to Supabase; Storage/R2/GDrive/Release/email only when there are changes); any destination failure exits non-zero and fails the job
7. **Dispatch capture is part of that run** — new council PDFs go to R2 `dispatch/`; a council 404 is logged at debug level and does not fail the run
8. **Upload data artifact** — `rph-data` with 90-day retention (`if: always()`)
9. **Notify on failure** — sends a failure-report email via Resend when `RESEND_API_KEY`/`NOTIFICATION_EMAIL` are configured

Job permissions: `actions: write`, `contents: write` (release upload).

**Secrets:**
| Secret | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Supabase service role key |
| `R2_ACCESS_KEY_ID` | R2 S3-compatible access key |
| `R2_SECRET_ACCESS_KEY` | R2 S3-compatible secret key |
| `CLOUDFLARE_ACCOUNT_ID` | R2 endpoint account ID |
| `RCLONE_GDRIVE_CONFIG` | Base64-encoded rclone GDrive config |
| `RESEND_API_KEY` | Resend email API key |
| `NOTIFICATION_EMAIL` | Email recipient |
| `RELEASE_PASSWORD` | Password for the encrypted release zip |

**Quality gates:**
- `make check` is the local mirror of CI: it runs the seven gates (react eslint, brand-color, client + worker unit tests, the production build with the bundle budget, ruff, mypy, pytest-with-coverage) and exits non-zero if any fails. It deliberately does **not** chain them with `&&` — the usual reason to run it locally is "what exactly did I break?", and a first failure would hide the others. Each gate prints its own `ok`/`FAIL` line, and a failure prints the tail of that gate's output. It also compares the local `ruff`/`mypy` versions against the pins in `.github/workflows/ci.yml` (read from the file, never duplicated) and prints a note when they differ, because that skew is how a tree passes locally and fails CI. The two audit scans are excluded: they need the network and only fail once an advisory exists, so CI owns them.
- `.github/workflows/ci.yml` is the only checks workflow (the separate `python.yml` and `ui.yml` were merged 2026-11; two entries bought nothing the filters did not already do). A single workflow can carry only one `paths:` trigger, so a `changes` job diffs the push — or the PR against its base — and sets `python` / `react` outputs; the real jobs run on those. It uses no extra action: `fetch-depth: 0` makes the base commit reachable and `git diff --name-only` is the whole implementation. An unusable base (new branch, force-push, all-zero sha) runs **every** job rather than none, because a skipped gate looks exactly like a passing one, and a change to `ci.yml` itself does the same.
- The `react-ui` job runs on `react-ui/**` — ESLint + brand-color gate (`check:colors`) + `tsc -b` + the client (Vitest) and worker (`node:test`) unit tests + a production build (`vite build` plus the `_worker.js` bundle) + the bundle budget + `npm audit --audit-level=high`. It defines **no** variables or secrets on purpose: the client bakes none in and the Worker resolves them per request from the Pages project, so a build that needed a placeholder would hide exactly the failure this job exists to catch. Node comes from `react-ui/.node-version` (24.22.1 — the same file Cloudflare Pages reads) rather than a floating major. Auto-deploys from `main` build `react-ui/` into `dist/`.
- The `python` job runs on `tgpc/`, `tests/`, `scripts/`, or `pyproject.toml` — `ruff check`, `ruff format --check` (pinned 0.16.6, matching pre-commit), `mypy` over `tgpc/` (pinned 2.4.0), the full pytest suite with the coverage gate (75% of `tgpc/`, `pyproject.toml`), and a `pip-audit` dependency vulnerability scan. `scripts/**` is included because `tests/` covers the shipped helpers; without it a scripts-only change would skip the pytest run that guards it. Data freshness deliberately does **not** gate pushes: it is an operational condition, so `react-ui/tests/e2e/app.spec.ts` asserts only the health *contract* (shape, not age) — freshness is the operator's job via the daily manual `make scrape`. (The former weekly k6 `load.yml` was removed 2026-09: agent-created, unread results. The 6-hourly `health.yml` freshness poll was removed 2026-10 for the same reason: manual scrape cadence made it pure noise. The 30-minute `uptime.yml` probe was removed 2026-11 on the same grounds — it alarmed through a GitHub issue nobody was watching, and lagged up to 30 minutes behind the failure it reported. `/api/health` is untouched: it still reports Supabase latency and `last_sync` age, and a browser visit is the check of record.)

**Dependency updates:**
`.github/dependabot.yml` opens grouped weekly PRs for minor + patch updates across `npm` (`/react-ui`), `pip` (root `pyproject.toml`) and `github-actions`, leaves majors as individual PRs, and caps open PRs at 5/3/3. Dependabot was removed 2026-09 in favour of manual bumps; it is back because the two audit gates (`pip-audit` in `.github/workflows/ci.yml`, `npm audit --audit-level=high` in `.github/workflows/ci.yml`) only fail **after** an advisory exists — the most expensive moment to upgrade — and they still run on every Dependabot PR, so a grouped bump cannot merge a known-vulnerable tree. `.github/workflows/dependabot-auto-merge.yml` then auto-merges every PR that passes the `gate` check — major, minor and patch — so no update waits for human review. `.github/workflows/dependabot-auto-close.yml` closes any Dependabot PR whose CI fails, so a breaking update never sits in the queue waiting for attention; Dependabot retries with newer versions next cycle. Together the two make dependency updates fully hands-off: success merges, failure disappears, and nothing lands on a human's plate.

---

## Testing

```bash
python3 -m pytest tests/ -v
mypy                                         # tgpc/ only, config in pyproject.toml
pytest tests/ -q --cov --cov-fail-under=75   # what CI runs
```

306 tests across 17 files. Coverage is measured over the installed package
(`tgpc/`, configured in `pyproject.toml`) and sits at ~77% today; CI fails
below **75%**. The number is a floor against erosion, not a target — raise it
when the suite genuinely improves, never lower it to unblock a change. The
one-shot helpers in `scripts/` are reported separately (they are exercised by
hand through the scheduled runners), so they are not part of the gate.

The gate was 65% until 2026-10. It was raised because the two worst-covered
modules were closed rather than argued away: the inactive-sweep and
`enrich_actives` paths are the only code that decides which reactivated
records reach the table, and they were at 40% and 0%. Both are now covered by
driving the real entry points with a fake Scraper/Supabase, which is also what
pins their safety behaviour — a record whose scraped identity disagrees with
the sweep's basic info is never upserted, and two records with a NULL
`serial_number` cannot collapse onto one identity.

Types are checked with `mypy` over the same scope (`tgpc/`), at 0 errors. It
is deliberately **not** `--strict` and not a pre-commit hook: the package is
annotation-light, so `disallow_untyped_defs` would report thousands of
"missing annotation" findings that say nothing about correctness, and a
self-contained hook environment (the `pre-commit` `mirrors-mypy` pattern)
cannot see the project's third-party stubs — it would report hundreds of
missing imports instead. The enabled flags are the ones that fire on real
mistakes (`no_implicit_optional`, `warn_unused_ignores`,
`warn_redundant_casts`); `boto3`/`botocore`/`pyzipper` are exempted because
they ship no `py.typed` marker and are wrapped in a thin adapter.

Per-file breakdown:

| File | Tests | What's tested |
|---|---|---|
| `test_scraper.py` | 29 | `_request` timeouts + clean pass-through, WAF/blocked detection (`BlockedError`), `extract_basic_records` (no table, bad rows, fallback table), `extract_detailed_info` (no records, full parse with photo/education/validity, legacy headers, missing tables, photo downscale → WebP on disk, no `img_dir`), TLS verification (chain + hostname, opt-in fingerprint pin), source-host rules (apex default, `TGPC_BASE_URL` override, TGPC photo-host allowlist) |
| `test_manager_update.py` | 9 | Safety guard (90% threshold), dedup/sort/GITHUB_OUTPUT, deterministic detail ordering, source-unavailable skip, +3 regressions covering `sync_to_*` return values |
| `test_manager_enrichment.py` | 3 | Enrichment saves first pending record, raises DataIntegrityError on registration mismatch, resolves records with `serial_number = None` (M2 regression) |
| `test_manager_sync.py` | 18 | Every `sync_to_*` destination's contract: fail-closed on missing credentials, True on success, False on transport/API failure. Release test uses real pyzipper and verifies encryption at upload time; email test asserts the Resend request shape |
| `test_manager_photos.py` | 11 | Photo upload→verify→local-delete pipeline, retry/backoff, size-mismatch rejection, batch error isolation (scrape/upsert failures don't abort the batch), `retry_photos` |
| `test_quota.py` | 8 | Quota reporter helpers (ref parsing, formatting) and every `check_*` fail-closed path on missing credentials |
| `test_inactive_sweep.py` | 19 | JSONL parsing (good/bad lines), checkpoint save/load roundtrip and corrupt-checkpoint fallback, resume skipping completed batches, partial-run slicing, `_sweep_regs` outcome counting + dedupe of already-known actives + per-record error isolation + parallel worker coverage + one-bar offset, batch loop checkpointing, CLI flag wiring |
| `test_cli.py` | 42 | `python3 -m tgpc` dispatch: which Manager method each subcommand reaches, a failed destination exits 1, `update` delta/removal/no-change paths, `--no-sync` skipping every cloud step, the `fetch-dg` guards (`--no-resume` refuses to wipe a checkpoint, no IDs is a usage error, worker override clamps to 16), `dispatch` flags passed through and a failed upload exiting 1, WARP ownership (never disconnects a connection it did not open), creds set/list/delete |
| `test_dispatch.py` | 18 | Dispatch-list sync: every council naming scheme normalised to `DLDDMMYYYY[suffix].pdf`, impossible dates and unrelated PDFs rejected, page parsing (dedupe, date sort, `jsessionid` stripped), missing-only plan, download/upload verification (error pages and size mismatches refused), and a council 404 logged without failing the run |
| `test_enrich_actives.py` | 8 | The phase-3 upsert: identity mismatch refused, NULL serials do not collide, photo upload→link→delete and the failed-upload keep, `--limit`/`--workers` paths, missing-from-source counted as failed |
| `test_bugfix_regressions.py` | 19 | Restore-to-temp validation, backup rotation, release return codes, `--force` overrides, DetailError vs absence |
| `test_security_audit_regressions.py` | 27 | Audit remediations: DG PII RLS posture, DG artifacts kept out of the public R2 bucket, report-email HTML escaping, rclone temp paths, photo redirect validation, backup restore validation, DG Storage bucket publicity gate |
| `test_details_dg.py` | 56 | DG caption/detail parsing, captcha handling, and the RLS/Storage posture of the DG pipeline |
| `test_enrichment_no_details.py` | 11 | The listed-but-unserved report: normal-run one-liner + file, alert only when volume shows listing/detail divergence |
| `test_merge_refresh.py` | 3 | Post-scrape merged-column refresh: fill/newer-wins/skip rules, changed-columns-only upserts, fail-closed credentials |
| `test_backfill_missing.py` | 5 | Blank-only backfill contract: fills an empty column from the source, never overwrites an existing value, never blanks a column, never patches a record whose identity differs |

All tests use mocking (no real HTTP or Supabase calls). The `supabase` module is mocked globally before imports.

### Frontend

**Unit tests:** `react-ui` runs two suites under one command (`npm run test:unit`).

- **Client (Vitest)** — 49 tests across 6 files: `tests/query.test.ts` (URL ↔ search-state roundtrip), `tests/api.test.ts` (every status mapping: 404/400/429 + `Retry-After`/5xx/throw, notices/dispatch outcomes, auth error codes, safe post-login redirect), `tests/exporters.test.ts` (CSV formula-injection guard), `tests/dates.test.ts` (IST formatting), `tests/dispatchNames.test.ts` (file-name validation) and `tests/registrySearch.test.ts` (category-aware server filter routing).
- **Worker (`node:test`)** — 106 tests across 16 files under `worker/`: the site gate and full Better Auth/D1 flow on an in-memory SQLite shim (`site.test.ts` — public exceptions, protected 302/401, allowlist enforcement/revocation, sign-up/sign-in/out, unconfigured 503, quota-secret escape hatch), signed-cookie admin session creation/verification and the `isAuthed` fail-closed path (`lib/auth.test.ts`), the two-tier limiter (`lib/rateLimit.test.ts`), the edge cache, the record contract (`lib/db/records.test.ts`, `lib/publicRow.test.ts`), dispatch-name and listing rules, DG contact mapping, IST timestamps, photo-token signing/verification (`lib/photoToken.test.ts`), search-query validation (`routes/search.test.ts`), the dispatch listing's stale fallback (`routes/dispatch.test.ts`), the API router (404/405/HEAD, dynamic segments, security headers — `router.test.ts`), and the session-gated admin links endpoint (`routes/adminLinks.test.ts`).

The worker tests import the same `.ts` sources the bundle is built from (no
build step, no framework: Node's built-in runner strips the types), so a route
handler is exercised exactly as it ships.

**E2E tests:** `react-ui/tests/e2e/` (Playwright, desktop + Pixel 5 projects,
against the Vite dev server whose `/api/*` proxy serves the live read API):
shell/registry overview, search + URL roundtrip, a two-character query explanation,
category chip, column sorting, profile drawer with photo, back-button restore,
notices with working PDF links and a shareable year filter, the dispatch
listing, the locked admin gate (renders locked; rejects a wrong key), unknown-
path fallback and a deep link, plus axe a11y (zero serious/critical violations
on every page in light and dark, results and drawer included). On demand
(`npm run test:e2e`), never in the push gate — the upstream is a shared
resource.

**Gate contract:** `react-ui/tests/gate/gate.spec.ts` runs against a **deployed**
origin (`npx playwright test --config=playwright.gate.config.ts`, baseURL
`PROD_URL ?? https://tgpc.pages.dev`) with a fresh unauthenticated context:
`/` and `/admin` redirect to `/login`, `/login`, `/notice` and `/dispatch`
render, public notices/dispatch listings, cover stats and file links answer,
and protected APIs return 401. It is
rollout-aware: before `/api/auth-config` exists on the origin it asserts the
previous open contract so a PR can pass against the currently deployed build,
then pins the new gate automatically once deployed. CI runs this in `ci.yml`'s
`e2e` job.

---

## Pre-commit

`.pre-commit-config.yaml` runs on commit for staged files:

**Python** (root, via `astral-sh/ruff-pre-commit` v0.16.6): `ruff check --fix` + `ruff-format` on changed Python files.

**Frontend** (local hooks, run from `react-ui/`): `react-eslint` (ESLint flat config, 0 errors), `react-typecheck` (`tsc -b`) and `react-check-colors` (brand-color gate, `npm run check:colors`) on changed client/worker/script files. `requirements`: a `node`/`npm` install is expected on the dev machine.

No Black, no trailing-whitespace, or end-of-file-fixer hooks.

---

## Deployment

| Component | Method | URL |
|---|---|---|---|
| Frontend | Cloudflare Pages (auto-deploy from `main`, root `react-ui/`, output `dist/`) | `https://tgpc.pages.dev` |
| CI/CD | GitHub Actions (manual trigger) | `github.com/tgpc-org/tgpc/actions` |
| Data download | GitHub Release | Tag `rphjson`, file `rph.json` |

---

## See Also

- `DESIGN.md` — design rationale, failure posture and decision log
- `react-ui/BrandColors.md` — mandatory palette and enforcement notes
- `README.md` — Project overview and quick-start
