/**
 * Boundary between database rows and the UI's `PharmacistRecord`.
 *
 * PostgREST hands back `unknown` JSON. Casting it straight to
 * `PharmacistRecord` (the old behaviour) made the type a promise nobody
 * checked: a renamed column or a new category value sailed through and broke
 * rendering silently. This module is the one place that turns a row into a
 * record, and it refuses rows that do not match the contract.
 *
 * Pure module (no bindings, no fetch), so `node --test` can import it.
 */
import type { Category, EducationEntry, PharmacistRecord, WorkExperience } from '../shared/types.ts';
import type { SearchPharmacistsRow } from './schema.ts';

/** Categories the pipeline and the UI both understand; see `tgpc/scraper.py`. */
export const CATEGORIES: readonly Category[] = [
	'BPharm',
	'DPharm',
	'MPharm',
	'PharmD',
	'QC',
	'QP'
];

export function isCategory(value: unknown): value is Category {
	return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

/** Trimmed non-empty string, or null. */
function text(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return trimmed === '' ? null : trimmed;
}

function finiteNumber(value: unknown): number | undefined {
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Keep only string-valued keys, so a shape change cannot leak objects into the UI. */
function stringRecord(value: unknown): Record<string, string> | null {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
	const out: Record<string, string> = {};
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry === 'string' && entry !== '') out[key] = entry;
	}
	return Object.keys(out).length > 0 ? out : null;
}

function education(value: unknown): EducationEntry[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const out: EducationEntry[] = [];
	for (const entry of value) {
		const row = stringRecord(entry);
		if (row) out.push(row as EducationEntry);
	}
	return out.length > 0 ? out : undefined;
}

function workExperience(value: unknown): WorkExperience | undefined {
	const row = stringRecord(value);
	return row ? (row as WorkExperience) : undefined;
}

/**
 * Map one row (search RPC or `rph` select) to a record.
 *
 * Returns null when the row cannot be trusted: no registration number, no
 * name, or a category outside the known set. Null is a contract failure, not
 * an empty result — callers must not render it as "record not found".
 */
export function toPublicRecord(row: unknown): PharmacistRecord | null {
	if (typeof row !== 'object' || row === null || Array.isArray(row)) return null;
	// The controller only inspects the ten safe columns; the cast is safe
	// because every field is re-validated below before it reaches a record.
	const r = row as Partial<SearchPharmacistsRow>;

	const registration_number = text(r.registration_number);
	const name = text(r.name);
	const category = r.category;
	if (!registration_number || !name || !isCategory(category)) return null;

	const record: PharmacistRecord = {
		registration_number,
		name,
		father_name: text(r.father_name),
		category
	};

	const serial_number = finiteNumber(r.serial_number);
	const gender = text(r.gender);
	const validity_date = text(r.validity_date);
	const status = text(r.status);
	const photo_url = text(r.photo_url);
	const edu = education(r.education);
	const work = workExperience(r.work_experience);

	if (serial_number !== undefined) record.serial_number = serial_number;
	if (gender !== null) record.gender = gender;
	if (validity_date !== null) record.validity_date = validity_date;
	if (status !== null) record.status = status;
	if (photo_url !== null) record.photo_url = photo_url;
	if (edu !== undefined) record.education = edu;
	if (work !== undefined) record.work_experience = work;

	return record;
}

/**
 * Map a PostgREST array body, dropping rows that fail the contract.
 *
 * Returns null when the body is not an array at all (error object, prose,
 * truncated response) so the route can answer 502 instead of "0 results".
 * `dropped` lets the caller surface drift in logs rather than silently
 * shrinking a result set.
 */
export function toPublicRecords(rows: unknown): { records: PharmacistRecord[]; dropped: number } | null {
	if (!Array.isArray(rows)) return null;
	const records: PharmacistRecord[] = [];
	let dropped = 0;
	for (const row of rows) {
		const record = toPublicRecord(row);
		if (record) records.push(record);
		else dropped += 1;
	}
	return { records, dropped };
}
