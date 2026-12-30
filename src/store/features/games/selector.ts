import type { RootState } from '@/store'

export const selectGames = (state: RootState) => state.games.games

export const selectGamesLoading = (state: RootState) => state.games.loading

export const selectGamesError = (state: RootState) => state.games.error

export const selectGamesPagination = (state: RootState) => state.games.pagination

export const selectGamesFilters = (state: RootState) => state.games.filters

// Selector for last applied filters (caché)
export const selectLastAppliedFilters = (state: RootState) => state.games.lastAppliedFilters

export const selectNeedsRefresh = (state: RootState) => state.games.needsRefresh

export const selectGameById = (gameId: number) => (state: RootState) =>
	state.games.games.find((game) => game.id === gameId) ?? (state.games.currentGame?.id === gameId ? state.games.currentGame : undefined)
