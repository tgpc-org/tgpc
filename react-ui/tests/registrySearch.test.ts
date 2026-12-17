import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasActiveFilters, searchWithRefiners } from '../src/lib/api';
import { EMPTY_REGISTRY, type RegistryState } from '../src/lib/query';
import { searchFiltersOf } from '../src/pages/Registry';

const state = (patch: Partial<RegistryState> = {}): RegistryState => ({
  ...EMPTY_REGISTRY,
  ...patch,
});

function mockFetch(): ReturnType<typeof vi.fn> {
	const fetchMock = vi.fn(async (..._args: unknown[]) => ({
		ok: true,
		status: 200,
		json: async () => [],
	}));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('registry category filters', () => {
	it('includes category chips in the server filter set', () => {
		const f = searchFiltersOf(state({ categories: ['BPharm'], q: 'ramesh' }));
		expect(f.category).toEqual(['BPharm']);
		expect(hasActiveFilters(f)).toBe(true);
	});

	it('keeps refiners and category together', () => {
		const f = searchFiltersOf(state({ categories: ['DPharm'], name: 'rama' }));
		expect(f.name).toBe('rama');
		expect(f.category).toEqual(['DPharm']);
	});

	it('makes a category-only search active (no text query needed)', () => {
		expect(hasActiveFilters(searchFiltersOf(state({ categories: ['QC'] })))).toBe(true);
		expect(hasActiveFilters(searchFiltersOf(state()))).toBe(false);
	});

	it('sends a category-only search to /api/refine with the category param', async () => {
		const fetchMock = mockFetch();
		await searchWithRefiners('', searchFiltersOf(state({ categories: ['QC'] })));

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const url = new URL(String(fetchMock.mock.calls[0][0]), 'https://tgpc.test');
		expect(url.pathname).toBe('/api/refine');
		expect(url.searchParams.get('category')).toBe('QC');
	});

	it('sends category + query through /api/refine', async () => {
		const fetchMock = mockFetch();
		await searchWithRefiners('ramesh', searchFiltersOf(state({ categories: ['BPharm'] })));

		const url = new URL(String(fetchMock.mock.calls[0][0]), 'https://tgpc.test');
		expect(url.pathname).toBe('/api/refine');
		expect(url.searchParams.get('q')).toBe('ramesh');
		expect(url.searchParams.get('category')).toBe('BPharm');
	});

	it('keeps the ranked /api/search path when there is no category or refiner', async () => {
		const fetchMock = mockFetch();
		await searchWithRefiners('ramesh', searchFiltersOf(state()));

		const url = new URL(String(fetchMock.mock.calls[0][0]), 'https://tgpc.test');
		expect(url.pathname).toBe('/api/search');
	});
});
