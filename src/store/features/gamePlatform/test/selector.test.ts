import { selectPlatforms, selectActivePlatforms, selectPlatformLoading, selectPlatformError, selectPlatformPagination } from '../selector'
import type { RootState } from '@/store'

const platforms = [
	{ id: 1, name: 'PC', isActive: true },
	{ id: 2, name: 'PS5', isActive: true },
]

const makeState = (overrides: Partial<RootState['gamePlatform']> = {}): RootState =>
	({
		gamePlatform: {
			platforms,
			activePlatforms: platforms,
			loading: false,
			error: null,
			pagination: { page: 1, pageSize: 50, totalCount: 2 },
			filters: {},
			...overrides,
		},
	}) as unknown as RootState

describe('gamePlatform selectors', () => {
	it('selectPlatforms returns all platforms', () => {
		expect(selectPlatforms(makeState())).toEqual(platforms)
	})

	it('selectActivePlatforms returns active platforms', () => {
		expect(selectActivePlatforms(makeState())).toEqual(platforms)
	})

	it('selectPlatformLoading returns loading', () => {
		expect(selectPlatformLoading(makeState({ loading: true } as any))).toBe(true)
	})

	it('selectPlatformError returns error', () => {
		expect(selectPlatformError(makeState({ error: 'err' } as any))).toBe('err')
	})

	it('selectPlatformPagination returns pagination', () => {
		expect(selectPlatformPagination(makeState())).toEqual(expect.objectContaining({ totalCount: 2 }))
	})
})
