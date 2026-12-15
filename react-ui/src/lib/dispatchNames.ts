/**
 * Dispatch PDF naming, mirrored from the live app
 * (`ui/src/lib/dispatchNames.ts` + the page's parser) so the React build and
 * the SvelteKit build agree on what a valid dispatch file is.
 *
 * Real names look like `DL01052023.pdf` or `DL03062020C.pdf` — "DL", day,
 * month, year, then an optional letter for same-day duplicates.
 */

export const DISPATCH_PREFIX = 'dispatch/';

/** Longest plausible file name; also keeps absurd URLs out of the route. */
const MAX_NAME_LENGTH = 30;

/** `DL` + DD + MM + YYYY + optional suffix + `.pdf` */
const DISPATCH_NAME_RE = /^DL(\d{2})(\d{2})(\d{4})([A-Z]*)\.pdf$/i;

export function isDispatchName(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= MAX_NAME_LENGTH &&
    !name.includes('/') &&
    !name.includes('..') &&
    DISPATCH_NAME_RE.test(name)
  );
}

export interface ParsedDispatchName {
  d: string;
  mo: string;
  y: string;
  date: Date;
}

/**
 * `DL02062026.pdf` -> 2 June 2026. Returns undefined for a name outside the
 * schema, so a stray upload renders as a plain file instead of a wrong date.
 */
export function parseDispatchName(name: string): ParsedDispatchName | undefined {
  const m = DISPATCH_NAME_RE.exec(name);
  if (!m) return undefined;
  const [, d, mo, y] = m;
  const day = Number(d);
  const month = Number(mo);
  const year = Number(y);
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const date = new Date(year, month - 1, day);
  // Reject impossible calendar dates (e.g. 31-02).
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return undefined;
  }
  return { d, mo, y, date };
}

/** Download URL for one dispatch PDF (public, rate-limited by the server). */
export function dispatchFileUrl(name: string): string {
  return `/api/dispatch/${encodeURIComponent(name)}`;
}
