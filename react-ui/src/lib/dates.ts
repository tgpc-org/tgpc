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
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
