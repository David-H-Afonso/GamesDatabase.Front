import type { RootState } from '@/store'
import type { GamePlayedStatusState } from '@/models/store/GamePlayedStatusState'

const selectState = (state: RootState) => state.gamePlayedStatus as GamePlayedStatusState

export const selectPlayedStatuses = (state: RootState) => selectState(state).playedStatuses

export const selectActivePlayedStatuses = (state: RootState) => selectState(state).activePlayedStatuses

export const selectPlayedLoading = (state: RootState) => selectState(state).loading

export const selectPlayedError = (state: RootState) => selectState(state).error

export const selectPlayedPagination = (state: RootState) => selectState(state).pagination

export const selectPlayedFilters = (state: RootState) => selectState(state).filters

export const selectPlayedState = (state: RootState) => selectState(state)

export const selectPlayedById = (state: RootState, id: number) => selectState(state).playedStatuses.find((s) => s.id === id) || null
