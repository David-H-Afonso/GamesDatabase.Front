import type { RootState } from '@/store'

export const selectReplayTypes = (state: RootState) => state.gameReplayType.replayTypes

export const selectSpecialReplayType = (state: RootState) => state.gameReplayType.specialReplayType

export const selectReplayTypesLoading = (state: RootState) => state.gameReplayType.loading

export const selectReplayTypesError = (state: RootState) => state.gameReplayType.error

export const selectReplayTypesPagination = (state: RootState) => state.gameReplayType.pagination
