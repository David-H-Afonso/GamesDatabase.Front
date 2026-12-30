import {
	selectGames,
	selectGamesLoading,
	selectGamesError,
	selectGamesPagination,
	selectGamesFilters,
	selectLastAppliedFilters,
	selectNeedsRefresh,
	selectGameById,
} from '../selector'
import type { RootState } from '@/store'

const games = [
	{ id: 1, name: 'Zelda', statusId: 10, platformId: 20 },
	{ id: 2, name: 'Mario', statusId: 10, platformId: 30 },
	{ id: 3, name: 'Halo', statusId: 11, platformId: 20 },
]

const makeState = (overrides: Partial<RootState['games']> = {}): RootState =>
	({
		games: {
			games,
			currentGame: null,
			loading: false,
			error: null,
			pagination: { page: 1, pageSize: 50, totalCount: 3 },
			filters: {},
			lastAppliedFilters: null,
			isDataFresh: true,
			needsRefresh: false,
			...overrides,
		},
	}) as unknown as RootState

describe('games selectors', () => {
	it('selectGames returns games array', () => {
		expect(selectGames(makeState())).toEqual(games)
	})

	it('selectGamesLoading returns loading flag', () => {
		expect(selectGamesLoading(makeState({ loading: true }))).toBe(true)
	})

	it('selectGamesError returns error', () => {
		expect(selectGamesError(makeState({ error: 'fail' }))).toBe('fail')
	})

	it('selectGamesPagination returns pagination', () => {
		expect(selectGamesPagination(makeState())).toEqual({ page: 1, pageSize: 50, totalCount: 3 })
	})

	it('selectGamesFilters returns filters', () => {
		expect(selectGamesFilters(makeState({ filters: { search: 'test' } as any }))).toEqual({ search: 'test' })
	})

	it('selectLastAppliedFilters returns lastAppliedFilters', () => {
		expect(selectLastAppliedFilters(makeState())).toBeNull()
	})

	it('selectNeedsRefresh returns needsRefresh', () => {
		expect(selectNeedsRefresh(makeState({ needsRefresh: true }))).toBe(true)
	})

	it('selectGameById finds game by id', () => {
		expect(selectGameById(2)(makeState())).toEqual(games[1])
	})

	it('selectGameById returns undefined for missing id', () => {
		expect(selectGameById(999)(makeState())).toBeUndefined()
	})

	it('selectGameById falls back to currentGame when the game is not in the list', () => {
		const currentGame = { id: 999, name: 'Imported only', statusId: 10 }
		expect(selectGameById(999)(makeState({ currentGame: currentGame as any }))).toEqual(currentGame)
	})
})
