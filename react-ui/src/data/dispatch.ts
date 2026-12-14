/**
 * MOCK DATA ONLY — dispatch-list filenames shaped like the real ones
 * (`DL{dd}{mm}{yyyy}[A-Z].pdf`, see ui/src/routes/dispatch/+page.svelte), so
 * the same filename parser exercises the same edge cases. Sizes are invented.
 */
export interface DispatchFile {
  name: string;
  size?: number;
  stale?: boolean;
}

export interface ParsedName {
  d: string;
  mo: string;
  y: string;
  date: Date;
}

const PATTERN = /DL(\d{2})(\d{2})(\d{4})[A-Z]*\.pdf/i;

export function parseDispatchName(name: string): ParsedName | null {
  const m = name.match(PATTERN);
  return m ? { d: m[1], mo: m[2], y: m[3], date: new Date(+m[3], +m[2] - 1, +m[1]) } : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Deterministic filler: same names, sizes and order on every render. */
function generate(count: number, year: number, suffix: string, offset: number): DispatchFile[] {
  const out: DispatchFile[] = [];
  for (let i = 0; i < count; i++) {
    const day = 1 + ((i * 7 + offset) % 27);
    const month = ((i * 5 + offset) % 12) + 1;
    const letter = i % 4 === 0 ? 'A' : i % 4 === 1 ? 'B' : '';
    out.push({
      name: `DL${pad(day)}${pad(month)}${year}${letter}.pdf`,
      size: (38 + ((i * 17) % 172)) * 1024,
      stale: year === 2024 && i % 9 === 0,
    });
  }
  return out;
}

export const DISPATCH_FILES: DispatchFile[] = [
  ...generate(44, 2026, 'A', 3),
  ...generate(26, 2025, '', 11),
  ...generate(14, 2024, '', 5),
];
