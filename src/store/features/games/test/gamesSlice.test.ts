import { describe, it, expect, beforeEach } from 'vitest'
import gamesReducer, { setFilters, invalidateCache, triggerGamesRefresh, clearGamesRefresh } from '../gamesSlice'
import type { GamesState } from '@/models/store/GamesState'
import { fetchGames, fetchGameById, createGame, updateGame as updateGameThunk, deleteGame } from '../thunk'
import { selectGameById } from '../selector'
import { createGame as makeGame, createGameList, resetIdCounter } from '@/test/factories'
import { createTestStore } from '@/test/utils/createTestStore'
import { DEFAULT_PAGE_SIZE } from '@/utils'

// ─── Helpers ─────────────────────────────────────────────────

const emptyPagination = {
	page: 1,
	pageSize: DEFAULT_PAGE_SIZE,
	totalCount: 0,
	totalPages: 0,
	hasNextPage: false,
	hasPreviousPage: false,
}

function makePagedResult(games = createGameList(2)) {
	return {
		data: games,
		page: 1,
		pageSize: DEFAULT_PAGE_SIZE,
		totalCount: games.length,
		totalPages: 1,
		hasNextPage: false,
		hasPreviousPage: false,
	}
}

// ─── Initial State ────────────────────────────────────────────

describe('gamesSlice — initial state', () => {
	it('has the expected initial shape', () => {
		const state = gamesReducer(undefined, { type: '@@INIT' })
		expect(state.games).toEqual([])
		expect(state.currentGame).toBeNull()
		expect(state.loading).toBe(false)
		expect(state.error).toBeNull()
		expect(state.pagination).toEqual(emptyPagination)
		expect(state.filters).toEqual({ sortBy: 'status', sortDescending: false })
		expect(state.lastAppliedFilters).toBeNull()
		expect(state.isDataFresh).toBe(false)
		expect(state.needsRefresh).toBe(false)
	})
})

// ─── Sync Reducers ────────────────────────────────────────────

describe('gamesSlice — sync reducers', () => {
	let state: GamesState

	beforeEach(() => {
		resetIdCounter()
		state = gamesReducer(undefined, { type: '@@INIT' })
	})

	it('triggerGamesRefresh sets needsRefresh to true', () => {
		const next = gamesReducer(state, triggerGamesRefresh())
		expect(next.needsRefresh).toBe(true)
	})

	it('clearGamesRefresh sets needsRefresh to false', () => {
		const triggered = gamesReducer(state, triggerGamesRefresh())
		const next = gamesReducer(triggered, clearGamesRefresh())
		expect(next.needsRefresh).toBe(false)
	})
})

// ─── Extra Reducers ───────────────────────────────────────────

describe('gamesSlice — extraReducers', () => {
	let state: GamesState

	beforeEach(() => {
		resetIdCounter()
		state = gamesReducer(undefined, { type: '@@INIT' })
	})

	it('fetchGames.pending sets loading=true and clears error', () => {
		const action = fetchGames.pending('', {})
		const next = gamesReducer(state, action)
		expect(next.loading).toBe(true)
		expect(next.error).toBeNull()
	})

	it('fetchGames.fulfilled populates games, pagination and marks fresh', () => {
		const games = createGameList(2)
		const payload = makePagedResult(games)
		const action = fetchGames.fulfilled(payload, '', {})
		const next = gamesReducer(gamesReducer(state, fetchGames.pending('', {})), action)
		expect(next.loading).toBe(false)
		expect(next.games).toHaveLength(2)
		expect(next.pagination.totalCount).toBe(2)
		expect(next.isDataFresh).toBe(true)
	})

	it('fetchGames.rejected sets loading=false and error', () => {
		const action = fetchGames.rejected(null, '', {}, 'fetch error')
		const next = gamesReducer(gamesReducer(state, fetchGames.pending('', {})), action)
		expect(next.loading).toBe(false)
		expect(next.error).toBe('fetch error')
	})

	it('keeps the newest search when a superseded response or cancellation arrives late', () => {
		const earlierQuery = { search: 'earlier fixture' },
			latestQuery = { search: 'latest fixture' }
		const games = [makeGame({ name: 'Latest fixture' })]
		const earlier = gamesReducer(state, fetchGames.pending('earlier', earlierQuery))
		const loading = gamesReducer(earlier, fetchGames.pending('latest', latestQuery))
		const cancelled = fetchGames.rejected(new DOMException('Superseded search', 'AbortError'), 'earlier', earlierQuery)
		expect(gamesReducer(loading, cancelled)).toBe(loading)
		const loaded = gamesReducer(loading, fetchGames.fulfilled(makePagedResult(games), 'latest', latestQuery))
		const stale = fetchGames.fulfilled(makePagedResult([makeGame({ name: 'Earlier fixture' })]), 'earlier', earlierQuery)
		expect(gamesReducer(loaded, stale).games).toEqual(games)
		expect(loaded.lastAppliedFilters).toEqual(latestQuery)
	})

	it('createGame.fulfilled prepends game and invalidates cache', () => {
		const game = makeGame({ id: 99 })
		const action = createGame.fulfilled(game, '', {} as any)
		const next = gamesReducer(state, action)
		expect(next.games[0]).toEqual(game)
		expect(next.pagination.totalCount).toBe(1)
		expect(next.isDataFresh).toBe(false)
	})

	// --- Missing pending/rejected + fetchGameById + bulkUpdateGames coverage ---

	it('fetchGameById.pending sets loading=true', () => {
		const next = gamesReducer(state, fetchGameById.pending('', 1))
		expect(next.loading).toBe(true)
	})

	it('fetchGameById.fulfilled sets currentGame', () => {
		const game = makeGame({ id: 10 })
		const next = gamesReducer(state, fetchGameById.fulfilled(game, '', 10))
		expect(next.currentGame?.id).toBe(10)
		expect(next.loading).toBe(false)
	})

	it('fetchGameById.rejected sets error', () => {
		const next = gamesReducer(state, fetchGameById.rejected(null, '', 1, 'not found'))
		expect(next.error).toBe('not found')
		expect(next.loading).toBe(false)
	})

	it('createGame.pending sets loading=true', () => {
		const next = gamesReducer(state, createGame.pending('', {} as any))
		expect(next.loading).toBe(true)
	})

	it('createGame.rejected sets error', () => {
		const next = gamesReducer(state, createGame.rejected(null, '', {} as any, 'create err'))
		expect(next.error).toBe('create err')
	})

	it('updateGameThunk.pending sets loading=true', () => {
		const next = gamesReducer(state, updateGameThunk.pending('', { id: 1, gameData: {} as any }))
		expect(next.loading).toBe(true)
	})

	it('updateGameThunk.rejected does not set global error', () => {
		const next = gamesReducer(state, updateGameThunk.rejected(null, '', { id: 1, gameData: {} as any }, 'update err'))
		expect(next.error).toBeNull()
	})

	it('deleteGame.pending sets loading=true', () => {
		const next = gamesReducer(state, deleteGame.pending('', 1))
		expect(next.loading).toBe(true)
	})

	it('deleteGame.rejected sets error', () => {
		const next = gamesReducer(state, deleteGame.rejected(null, '', 1, 'delete err'))
		expect(next.error).toBe('delete err')
	})
})

// ─── Selectors ───────────────────────────────────────────────

describe('gamesSlice — selectors', () => {
	it('selectGameById returns the matching game', () => {
		const games = [makeGame({ id: 1 }), makeGame({ id: 2 })]
		const store = createTestStore({
			games: { ...gamesReducer(undefined, { type: '@@INIT' }), games },
		})
		const g = selectGameById(2)(store.getState())
		expect(g?.id).toBe(2)
	})

	it('selectGameById returns undefined for unknown id', () => {
		const store = createTestStore()
		expect(selectGameById(999)(store.getState())).toBeUndefined()
	})
})

// ─── Extra branch coverage ────────────────────────────────────

describe('gamesSlice — uncovered branches', () => {
	it('fetchGames.rejected with null payload uses fallback message', () => {
		const action = fetchGames.rejected(null, '', undefined as any)
		const next = gamesReducer(gamesReducer(undefined, fetchGames.pending('', undefined as any)), action)
		expect(next.error).toBe('Failed to fetch games')
	})

	it('fetchGameById.rejected with null payload uses fallback message', () => {
		const action = fetchGameById.rejected(null, '', 1)
		const next = gamesReducer(undefined, action)
		expect(next.error).toBe('Failed to fetch game')
	})

	it('createGame.rejected with null payload uses fallback message', () => {
		const action = createGame.rejected(null, '', {} as any)
		const next = gamesReducer(undefined, action)
		expect(next.error).toBe('Failed to create game')
	})

	it('updateGame.rejected with null payload does not set global error', () => {
		const action = updateGameThunk.rejected(null, '', {} as any)
		const next = gamesReducer(undefined, action)
		expect(next.error).toBeNull()
	})

	it('deleteGame.rejected with null payload uses fallback message', () => {
		const action = deleteGame.rejected(null, '', 1)
		const next = gamesReducer(undefined, action)
		expect(next.error).toBe('Failed to delete game')
	})

	it('fetchGames.fulfilled with undefined arg falls back to empty lastAppliedFilters', () => {
		const paged = makePagedResult()
		const action = fetchGames.fulfilled(paged, '', undefined as any)
		const next = gamesReducer(gamesReducer(undefined, fetchGames.pending('', undefined as any)), action)
		expect(next.lastAppliedFilters).toEqual({})
	})

	it('updateGame.fulfilled with non-existent game ID keeps list unchanged', () => {
		const games = [makeGame({ id: 1 }), makeGame({ id: 2 })]
		const state: GamesState = { ...gamesReducer(undefined, { type: '@@INIT' }), games }
		const updatedGame = makeGame({ id: 999, name: 'Unknown' })
		const action = updateGameThunk.fulfilled(updatedGame, '', {} as any)
		const next = gamesReducer(state, action)
		expect(next.games).toHaveLength(2)
		expect(next.games.find((g) => g.id === 999)).toBeUndefined()
	})

	it('updateGame.fulfilled with non-matching currentGame does not change currentGame', () => {
		const games = [makeGame({ id: 1 }), makeGame({ id: 2 })]
		const currentGame = makeGame({ id: 5, name: 'Other' })
		const state: GamesState = { ...gamesReducer(undefined, { type: '@@INIT' }), games, currentGame }
		const updatedGame = makeGame({ id: 1, name: 'Updated' })
		const action = updateGameThunk.fulfilled(updatedGame, '', {} as any)
		const next = gamesReducer(state, action)
		expect(next.currentGame?.id).toBe(5)
		expect(next.currentGame?.name).toBe('Other')
	})

	it('updateGame.fulfilled with null currentGame does not error', () => {
		const games = [makeGame({ id: 1 })]
		const state: GamesState = { ...gamesReducer(undefined, { type: '@@INIT' }), games, currentGame: null }
		const updatedGame = makeGame({ id: 1, name: 'Updated' })
		const action = updateGameThunk.fulfilled(updatedGame, '', {} as any)
		const next = gamesReducer(state, action)
		expect(next.currentGame).toBeNull()
		expect(next.games[0].name).toBe('Updated')
	})

	it('deleteGame.fulfilled with non-matching currentGame does not clear currentGame', () => {
		const games = [makeGame({ id: 1 }), makeGame({ id: 2 })]
		const currentGame = makeGame({ id: 5 })
		const state: GamesState = { ...gamesReducer(undefined, { type: '@@INIT' }), games, currentGame }
		const action = deleteGame.fulfilled(1, '', 1)
		const next = gamesReducer(state, action)
		expect(next.currentGame?.id).toBe(5)
		expect(next.games).toHaveLength(1)
	})

	it('deleteGame.fulfilled with null currentGame does not error', () => {
		const games = [makeGame({ id: 1 }), makeGame({ id: 2 })]
		const state: GamesState = { ...gamesReducer(undefined, { type: '@@INIT' }), games, currentGame: null }
		const action = deleteGame.fulfilled(1, '', 1)
		const next = gamesReducer(state, action)
		expect(next.currentGame).toBeNull()
		expect(next.games).toHaveLength(1)
	})
})

// ─── The cached list follows every change ────────────────────

describe('gamesSlice — cached list', () => {
	const game = makeGame({ id: 5, name: 'Old' })
	const loaded: GamesState = { ...gamesReducer(undefined, { type: '@@INIT' }), games: [game], currentGame: game, isDataFresh: true }

	it('setFilters sets filters and invalidates cache', () => {
		const next = gamesReducer(loaded, setFilters({ sortBy: 'name', sortDescending: true }))
		expect(next.filters).toEqual({ sortBy: 'name', sortDescending: true })
		expect(next.isDataFresh).toBe(false)
	})

	it('invalidateCache sets isDataFresh to false', () => {
		expect(gamesReducer(loaded, invalidateCache()).isDataFresh).toBe(false)
	})

	it('updateGame.fulfilled updates the list and the open game, and invalidates cache', () => {
		const updated = makeGame({ id: 5, name: 'New' })
		const next = gamesReducer(loaded, updateGameThunk.fulfilled(updated, '', { id: 5, gameData: { id: 5, name: 'New', statusId: 1 } }))
		expect(next.games[0].name).toBe('New')
		expect(next.currentGame?.name).toBe('New')
		expect(next.isDataFresh).toBe(false)
	})

	it('deleteGame.fulfilled removes the game, closes it and invalidates cache', () => {
		const next = gamesReducer(loaded, deleteGame.fulfilled(5, '', 5))
		expect(next.games).toEqual([])
		expect(next.currentGame).toBeNull()
		expect(next.isDataFresh).toBe(false)
	})
})
