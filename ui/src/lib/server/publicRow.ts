/**
 * Final scrubbing of database rows before they reach a public caller.
 *
 * `photo_url` held the old R2 public-development URL. The bucket is private
 * now, but the column still exists in the database and the search RPC may
 * still select it. Never rely on the query alone: strip it at the response
 * boundary too, so a future column-list change cannot republish storage
 * locations (or hand a crawler the bucket hostname and object-key pattern).
 */
export function withoutPhotoUrl(row: Record<string, unknown>): Record<string, unknown> {
	const { photo_url: _photoUrl, ...safe } = row;
	return safe;
}
