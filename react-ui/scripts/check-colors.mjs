/**
 * Brand-colour gate for the React build.
 *
 * The single source of truth is `../BrandColors.md`. This script extracts
 * every hex literal used in `src/` and fails on anything that is not on the
 * sanctioned palette.
 *
 * Run: `npm run check:colors`
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SRC = join(ROOT, 'src');

/**
 * Sanctioned hex values (lowercase, `#rrggbb` or `#rgb`).
 * Mirrors BrandColors.md + the --t-* token block in app.css
 * (including the registered night background #2a2a2a).
 */
const ALLOWED = new Set([
  // TGPC brand accents
  '#00cc66', '#00b359', '#ef4444', '#9ca3af', '#2563eb',
  // legacy neutral tokens (kept for data/export compatibility)
  '#111827', '#6b7280', '#e5e7eb', '#f4f4f5', '#ffffff', '#f3f4f6', '#f8f9fa',
  '#f9fafb', '#374151', '#d1d5db', '#2a2a2a',
  // Slate neutral scale (light + dark surfaces and text)
  '#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b',
  '#475569', '#334155', '#1e293b', '#0f172a', '#020617', '#0b1220',
  // Emerald primary scale
  '#ecfdf3', '#d1fadf', '#6ee7b7', '#34d399', '#10b981', '#059669',
  '#067647', '#05603a',
  // Supporting accents (danger, info, data visualisation)
  '#fef3f2', '#fecdca', '#d92d20', '#b42318',
  '#eff8ff', '#b2ddff', '#84adff', '#60a5fa', '#1570ef', '#175cd3',
  '#6941c6', '#c11574', '#dc6803', '#f79009', '#0e9384',
]);

// Short forms expand to their long equivalents.
function expand(hex) {
  const h = hex.toLowerCase();
  if (h.length === 4) return `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  return h;
}

const HEX_RE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(tsx?|css)$/.test(entry)) out.push(full);
  }
  return out;
}

const offenders = [];
for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const match of line.matchAll(HEX_RE)) {
      const hex = expand(match[0]);
      if (!ALLOWED.has(hex)) {
        offenders.push(`${relative(ROOT, file)}:${i + 1}  ${match[0]}  ${line.trim().slice(0, 80)}`);
      }
    }
  });
}

if (offenders.length > 0) {
  console.error(`Brand colours: ${offenders.length} offender(s) — not on the sanctioned palette:`);
  for (const o of offenders) console.error(`  ${o}`);
  console.error('\nPalette: BrandColors.md');
  process.exit(1);
}
console.log('Brand colours: ok');
