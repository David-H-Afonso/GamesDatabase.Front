import type { RootState } from '@/store'

export const selectGames = (state: RootState) => state.games.games

export const selectCurrentGame = (state: RootState) => state.games.currentGame

export const selectGamesLoading = (state: RootState) => state.games.loading

export const selectGamesError = (state: RootState) => state.games.error

export const selectGamesPagination = (state: RootState) => state.games.pagination

export const selectGamesFilters = (state: RootState) => state.games.filters

// Selector for last applied filters (caché)
export const selectLastAppliedFilters = (state: RootState) => state.games.lastAppliedFilters

export const selectIsDataFresh = (state: RootState) => state.games.isDataFresh

export const selectNeedsRefresh = (state: RootState) => state.games.needsRefresh

export const selectGamesState = (state: RootState) => state.games

export const selectGameById = (gameId: number) => (state: RootState) =>
	state.games.games.find((game) => game.id === gameId) ?? (state.games.currentGame?.id === gameId ? state.games.currentGame : undefined)

export const selectGamesByStatus = (statusId: number) => (state: RootState) => state.games.games.filter((game) => game.statusId === statusId)

export const selectGamesByPlatform = (platformId: number) => (state: RootState) => state.games.games.filter((game) => game.platformId === platformId)
