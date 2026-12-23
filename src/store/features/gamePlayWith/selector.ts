import type { RootState } from '@/store'
import type { GamePlayWith } from '@/models/api/GamePlayWith'

export const selectPlayWithOptions = (state: RootState) => state.gamePlayWith.playWithOptions

export const selectActivePlayWithOptions = (state: RootState) => state.gamePlayWith.activePlayWithOptions

export const selectPlayWithLoading = (state: RootState) => state.gamePlayWith.loading

export const selectPlayWithError = (state: RootState) => state.gamePlayWith.error

export const selectPlayWithPagination = (state: RootState) => state.gamePlayWith.pagination

export const selectPlayWithFilters = (state: RootState) => state.gamePlayWith.filters

export const selectPlayWithState = (state: RootState) => state.gamePlayWith

export const selectPlayWithById =
	(id: number) =>
	(state: RootState): GamePlayWith | undefined =>
		state.gamePlayWith.playWithOptions.find((p) => p.id === id)
