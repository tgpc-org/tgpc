/**
 * Shared date formatting helpers, mirrored from the live SvelteKit app
 * (`ui/src/lib/dates.ts`) so both builds format dates identically.
 *
 * The registry stores validity dates verbatim from the source in
 * "DD-Mon-YYYY" form ("07-Mar-2028"), while every picker/export path uses ISO
 * "YYYY-MM-DD". These helpers are the single conversion point between the two.
 */

/** Three-letter month abbreviations, indexable by `Date#getMonth()`. */
export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_NAMES_UPPER = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

const MONTH_INDEX: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * dd/mm/yyyy → ISO yyyy-mm-dd. The refiner accepts the same typed format as
 * the live DatePicker (ui/src/lib/DatePicker.svelte); the API then converts to
 * the DB's 'DD Mon YYYY'. Returns null for anything unparsable so a half-typed
 * date never filters the list down to nothing.
 */
export function parseDdMmYyyy(raw: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Reject 31/02 and friends: the constructed date must round-trip.
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCDate() !== day || probe.getUTCMonth() !== month - 1) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * ISO/UTC timestamp → fixed IST wall-clock text ("MON 15 DEC 2026 09:41:07 IST").
 *
 * Manual arithmetic instead of `toLocaleString(..., { timeZone })`: the
 * Cloudflare Workers runtime lacks full ICU, where that call can throw. The
 * `last_sync` value is stored as UTC, but every surface that shows it must say
 * IST explicitly.
 */
export function formatIstTimestamp(iso: string | null | undefined): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const d = new Date(time + IST_OFFSET_MS);
  const day = pad2(d.getUTCDate());
  const month = MONTH_NAMES_UPPER[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  const hh = pad2(d.getUTCHours());
  const mm = pad2(d.getUTCMinutes());
  const ss = pad2(d.getUTCSeconds());
  return `${WEEKDAYS[d.getUTCDay()].toUpperCase()} ${day} ${month} ${year} ${hh}:${mm}:${ss} IST`;
}

/** "DD-Mon-YYYY" — the registry's verbatim validity_date format. */
const DDMONYYYY_RE = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/;

/** ISO "YYYY-MM-DD" → "DD-Mon-YYYY" (what the DB stores), or null if unusable. */
export function formatDDMonYYYY(iso: string): string | null {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return `${pad2(d.getDate())}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
}

/** "DD-Mon-YYYY" → { day, monthIndex, year }, or null if it doesn't parse. */
export function parseDDMonYYYY(v: string): { day: number; monthIndex: number; year: number } | null {
  const m = v.trim().match(DDMONYYYY_RE);
  if (!m) return null;
  const monthIndex = MONTH_INDEX[m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()];
  if (monthIndex === undefined) return null;
  return { day: Number(m[1]), monthIndex, year: Number(m[3]) };
}

/** True when `iso` is a real ISO calendar date (yyyy-mm-dd). */
export function isIsoDate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

/** ISO "YYYY-MM-DD" → "DD/MM/YYYY" display form ('' when unusable). */
export function formatDdMmYyyy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}
