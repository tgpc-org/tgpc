# TGPC RPh Index — Colour & Design Tokens

Single source of truth for colour, typography and theme tokens. The palette was
expanded in the 2026 redesign to a modern slate + emerald system while keeping
the TGPC identity green as the brand accent.

## Core palette

### Brand accents

| Token | Hex | Usage |
|---|---|---|
| tgpc green | `#00cc66` | Logo mark gradient, accent dot, small highlights |
| tgpc green dark | `#00b359` | Gradient fallback / legacy accent |
| tgpc red | `#ef4444` | Legacy destructive / data accents |
| tgpc grey | `#9ca3af` | Legacy secondary accent |
| tgpc blue | `#2563eb` | Legacy info accent / BPharm data hue |

### Emerald primary (UI actions & success)

| Token | Hex | Usage |
|---|---|---|
| emerald 50 | `#ecfdf3` | Primary soft fill (light) |
| emerald 100 | `#d1fadf` | Primary soft border (light) |
| emerald 300 | `#6ee7b7` | Primary hover (dark) |
| emerald 400 | `#34d399` | Primary fill (dark) |
| emerald 500 | `#10b981` | Accent support |
| emerald 600 | `#059669` | Accent support |
| emerald 700 | `#067647` | Primary fill (light) — white text passes AA |
| emerald 800 | `#05603a` | Primary hover (light) |

### Slate neutrals (surfaces, text, borders)

| Slate step | Hex | Light usage | Dark usage |
|---|---|---|---|
| 50 | `#f8fafc` | Page background / subtle surface | Text primary |
| 100 | `#f1f5f9` | Surface / hover | — |
| 200 | `#e2e8f0` | Border / skeleton | Text soft |
| 300 | `#cbd5e1` | Soft border | Text soft |
| 400 | `#94a3b8` | Faint text | Muted text |
| 500 | `#64748b` | Muted text | Faint text |
| 600 | `#475569` | — | — |
| 700 | `#334155` | — | Soft border |
| 800 | `#1e293b` | — | Surface |
| 900 | `#0f172a` | Ink text / banner | Card surface |
| 950 | `#020617` | — | — |
| night | `#0b1220` | — | Page background |

### Supporting accents

| Name | Hex | Usage |
|---|---|---|
| danger tint / border | `#fef3f2` / `#fecdca` | Inactive / error soft fills (light) |
| danger | `#d92d20` / `#b42318` | Error/destructive text/dots |
| info tint / border | `#eff8ff` / `#b2ddff` | RPC badge soft fill (light) |
| info link | `#175cd3` | Links (light) |
| info link dark | `#84adff` / `#60a5fa` | Links (dark) |
| info accent | `#1570ef` | Accent support |

### Data visualisation (`CATEGORY_COLORS` in `src/lib/colors.ts`)

| Category | Hex |
|---|---|
| BPharm | `#2563eb` |
| DPharm | `#067647` |
| MPharm | `#6941c6` |
| PharmD | `#c11574` |
| QC | `#dc6803` |
| QP | `#64748b` |

Counts and labels always sit in ink/muted text next to a coloured dot — the data
hues are never used as small text.

## Semantic CSS tokens (`src/app.css`)

Components consume semantic variables rather than raw hex:

- Light: `--t-bg #f8fafc`, `--t-card #ffffff`, `--t-surface #f1f5f9`,
  `--t-border #e2e8f0`, `--t-ink #0f172a`, `--t-muted #64748b`,
  `--t-primary #067647`, `--t-primary-fg #ffffff`, `--t-link #175cd3`;
  modal/dialog scrim via `--t-overlay`.
- Dark: `--t-bg #0b1220`, `--t-card #0f172a`, `--t-surface #1e293b`,
  `--t-border #1e293b`, `--t-border-soft #334155`, `--t-ink #f8fafc`,
  `--t-muted #94a3b8`, `--t-primary #34d399`, `--t-primary-fg #0b1220`,
  `--t-link #84adff`.
- Brand tints / soft fills use alpha of the approved accent colours.

## Typography

Self-hosted latin variable subsets in `public/fonts/`:

- Body / UI: **Inter Variable** (`font-sans`)
- Display / headings: **Inter Tight Variable** (`font-display`)
- Monospace values (RPC numbers, dates, codes): **Geist Mono Variable** (`font-mono`)

All three are SIL Open Font License 1.1 (see `public/fonts/LICENSES.txt`).

## Rules (MANDATORY)

1. Use only the hex values listed here (and in `scripts/check-colors.mjs`).
   Never add an unlisted hex literal.
2. Prefer semantic `--t-*` tokens in components (`var(--t-ink)`, `var(--t-primary)`)
   over raw hex; inline hex is only for one-off data-viz or brand accents.
3. Contrast:
   - White text on `#067647` passes AA; white on `#00cc66` fails — never use
     white labels on bright TGPC green.
   - Dark text on `#34d399` is used for dark-mode primary buttons.
   - Small text uses `--t-ink` / `--t-muted`; brand hues are fills, tints,
     dots, borders and data marks.
4. The palette is machine-enforced: `cd react-ui && npm run check:colors` must
   report 0 offenders — keep its `ALLOWED` set and this file in sync.
5. Exports (CSV/PDF/email) stay light (print artifacts) and use the same
   category hue table.
