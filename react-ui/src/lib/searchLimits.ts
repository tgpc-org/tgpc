/**
 * Search ceilings — kept in step with the API worker's clamps.
 *
 * MAX_SEARCH_RESULTS caps how much the backend returns for one query; at the
 * cap the UI says so rather than implying the list is complete.
 * RESULT_PAGE_SIZE is how many rows mount at once ("Load more" reveals the
 * next slice).
 */
export const MAX_SEARCH_RESULTS = 200;
export const RESULT_PAGE_SIZE = 50;

export function isTruncated(rowCount: number): boolean {
  return rowCount >= MAX_SEARCH_RESULTS;
}
