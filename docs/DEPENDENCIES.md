# Dependency Policy

How this repo decides what to depend on, when to upgrade, and what CI enforces.
The goal is a small, predictable surface that changes on a schedule instead of
in the middle of an incident.

## Principles

1. **Runtime dependencies are a budget, not a convenience.** The client ships
   six (`react`, `react-dom`, `jspdf`, `jspdf-autotable`,
   `@radix-ui/react-dialog`, `@phosphor-icons/react`); everything else —
   including the `@supabase/supabase-js` client and the UI kit that was
   evaluated — was dropped in favour of `fetch` and native markup. A new one
   needs a sentence in the PR explaining why the platform or an existing
   dependency cannot do the job.
2. **The lockfile is the contract.** CI installs with `npm ci`; `package.json`
   ranges describe intent, `package-lock.json` decides what runs. Never edit the
   lockfile by hand.
3. **One runtime, one version.** `react-ui/.node-version` is the Node the
   client build, the Worker bundle and CI all use; `react-ui/package.json`
   `engines.node` must not promise more.
4. **Build tools are pinned where a major is a migration.** Wrangler and Vite
   majors change how the Pages project is built and served (`_worker.js`,
   `_routes.json`, the output layout), so they are read before merging, not
   auto-merged blind.
5. **Everything else floats within a major.** Caret ranges let patch/minor
   fixes arrive; the published bundle is protected by `react-ui/budget.json`.

## What automation does

| Ecosystem | Schedule | Grouping | Notes |
|---|---|---|---|
| npm (`/react-ui`) | Mondays 05:00 IST | one minor+patch PR | `@types/node` major pinned to the runtime |
| pip (`/`) | Mondays 05:00 IST | one minor+patch PR | dev tools are pinned in CI, not here |
| GitHub Actions | Mondays 05:00 IST | one minor+patch PR | |

Major npm bumps arrive as individual PRs because they need a changelog read.
`@types/node` majors are ignored: typechecking against Node 26 types would bless
APIs the Node 24 Worker does not have.

## Gates that must stay on

| Gate | Where | Fails when |
|---|---|---|
| `npm audit --audit-level=high` | `.github/workflows/ci.yml` (react-ui job) | high/critical advisory in the installed tree |
| `pip-audit` | `.github/workflows/ci.yml` (python job) | any known vulnerable package |
| `npm run check:budget` | after `npm run build` in CI | client payload over `react-ui/budget.json` |

Audits need the network, so they live in CI; `make audit` runs the same two
checks locally when you want them before pushing. They are deliberately not
part of `make check`.

## Handling an advisory

- **New advisory against a pinned transitive package** → short, dedicated PR
  (override or direct bump) with the advisory link in the description. Do not
  bundle it with feature work.
- **Advisory inside a major that needs a migration** (Vite, Wrangler) →
  pin or override the transitive package if possible; otherwise plan the
  migration and record it here.
- **Never lower `--audit-level`** or add blanket ignores to make a build green.
  If an advisory is genuinely not exploitable here, document the reasoning in
  the PR and use a targeted override.

## Adding a dependency

1. Check the platform first (Workers Cache API, `fetch`, `crypto.subtle`,
   `jspdf`) — the runtime already provides more than it seems.
2. Prefer a dev dependency: build-time tools never reach the client.
3. If it reaches the browser, run `npm run build && npm run check:budget` and
   include the before/after numbers in the PR.
4. Add it in a PR that is only about that dependency.

## Upgrading

- Merge the weekly grouped PR once its `gate` check is green.
- After a Vite, Rolldown, Wrangler or Tailwind bump, verify the Cloudflare
  preview: `/api/health` 200, a search, a record drawer, and a dispatch
  download. A Rolldown bump also rebuilds `dist/_worker.js` — confirm the bundle
  budget gate still passes and `/api/*` still answers.
- If a bump breaks the budget gate, decide explicitly: remove the weight, or
  raise the limit in the same PR with a note.
