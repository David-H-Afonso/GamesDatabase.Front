import type { RootState } from '@/store'
import type { GameStatus } from '@/models/api/GameStatus'

export const selectStatuses = (state: RootState) => state.gameStatus.statuses

export const selectActiveStatuses = (state: RootState) => state.gameStatus.activeStatuses

// Selector for special/predefined statuses
export const selectSpecialStatuses = (state: RootState) => state.gameStatus.specialStatuses

export const selectStatusLoading = (state: RootState) => state.gameStatus.loading

export const selectStatusError = (state: RootState) => state.gameStatus.error

export const selectStatusPagination = (state: RootState) => state.gameStatus.pagination

export const selectStatusFilters = (state: RootState) => state.gameStatus.filters

export const selectStatusesState = (state: RootState) => state.gameStatus

export const selectStatusById =
	(id: number) =>
	(state: RootState): GameStatus | undefined =>
		state.gameStatus.statuses.find((s) => s.id === id)
