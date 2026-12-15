/**
 * Brand-colour gate for the React build.
 *
 * The single source of truth is `../ui/src/lib/BrandColors.md`. This script
 * extracts every hex literal used in `src/` and fails on anything that is not
 * on the sanctioned palette (the same list the SvelteKit gate enforces, plus
 * the Kumo theme tokens defined in app.css).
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
 * Mirrors ui/src/lib/BrandColors.md + the Kumo token block in app.css.
 */
const ALLOWED = new Set([
  // TGPC brand
  '#00cc66', '#00b359', '#ef4444', '#9ca3af', '#2563eb',
  // supporting neutrals
  '#111827', '#6b7280', '#e5e7eb', '#f4f4f5', '#ffffff', '#f3f4f6', '#f8f9fa',
  '#f9fafb', '#374151', '#d1d5db',
  // kumo theme block (app.css @theme) — canvas/surface/ink scale
  '#0b0d10', '#12161c', '#171d24', '#1e242e', '#252c37', '#39424f',
  '#59616d', '#78818e', '#9aa3ae', '#c3cad4', '#dde3ea', '#f6f8fa',
  // blueprint grid / print
  '#e8edf2', '#10151b',
  // dark-mode link: brand blue lightened for contrast on dark surfaces
  '#93b4f5',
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
  console.error('\nPalette: ../ui/src/lib/BrandColors.md');
  process.exit(1);
}
console.log('Brand colours: ok');
