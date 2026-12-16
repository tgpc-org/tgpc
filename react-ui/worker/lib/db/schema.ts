/**
 * Database contract for the `public` schema.
 *
 * Mirrored from `supabase/migrations/*.sql`, which are themselves dumps of the
 * live project. When a migration changes a column or a function signature,
 * change this file in the same PR — that is what keeps the UI's idea of a row
 * from drifting away from production.
 *
 * Types only: nothing here reaches the client bundle, and nothing here talks
 * to the database. Row shaping and validation live in `./records.ts`.
 */

/** Any value PostgREST can return for a `json`/`jsonb` column. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** One row of `public.rph` (baseline migration 20260101000000). */
export interface RphRow {
	id: number;
	serial_number: number | null;
	registration_number: string;
	name: string;
	father_name: string | null;
	category: string | null;
	gender: string | null;
	validity_date: string | null;
	status: string | null;
	education: Json | null;
	work_experience: Json | null;
	photo_url: string | null;
	date_of_registration: string | null;
	home_state: string | null;
	/** DG-sourced PII. Service-role only; never selected by public routes. */
	dob: string | null;
	home_address: string | null;
	mobile_no: string | null;
	email_id: string | null;
	renewal_validity: string | null;
}

/** One row of `public.metadata` (`last_sync`, etc.). */
export interface MetadataRow {
	key: string;
	value: string;
	updated_at: string | null;
}

/** One row of `public.rph_dg_contacts` — captcha-gated PII, admin only. */
export interface RphDgContactRow {
	registration_number: string;
	serial_number: number | null;
	dob: string | null;
	date_of_registration: string | null;
	renewal_validity: string | null;
	home_address: string | null;
	home_state: string | null;
	work_study_address: string | null;
	work_study_state: string | null;
	mobile_no: string | null;
	email_id: string | null;
	dg_fetched_at: string | null;
}

/** The ten safe columns `search_pharmacists` returns (no PII). */
export interface SearchPharmacistsRow {
	registration_number: string;
	name: string;
	father_name: string | null;
	category: string | null;
	gender: string | null;
	validity_date: string | null;
	status: string | null;
	photo_url: string | null;
	serial_number: number | null;
	education: Json | null;
	work_experience: Json | null;
}

/** `get_rph_stats()` payload. `categories` is keyed by the raw DB value. */
export interface RphStatsPayload {
	total: number;
	active: number;
	inactive: number;
	unknown: number;
	categories: Record<string, number> | null;
}

/** Shape of the `public` schema, for callers that want `Database['public']`. */
export interface Database {
	public: {
		Tables: {
			rph: { Row: RphRow; Insert: Partial<RphRow>; Update: Partial<RphRow> };
			metadata: { Row: MetadataRow; Insert: MetadataRow; Update: Partial<MetadataRow> };
			rph_dg_contacts: {
				Row: RphDgContactRow;
				Insert: RphDgContactRow;
				Update: Partial<RphDgContactRow>;
			};
		};
		Functions: {
			search_pharmacists: {
				Args: { q: string; lim: number };
				Returns: SearchPharmacistsRow[];
			};
			get_rph_stats: { Args: Record<string, never>; Returns: RphStatsPayload };
		};
	};
}
