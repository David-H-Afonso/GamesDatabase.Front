import type { RootState } from '@/store'
import type { GamePlatformState } from '@/models/store/GamePlatformState'

const selectState = (state: RootState) => state.gamePlatform as GamePlatformState

export const selectPlatforms = (state: RootState) => selectState(state).platforms

export const selectActivePlatforms = (state: RootState) => selectState(state).activePlatforms

export const selectPlatformLoading = (state: RootState) => selectState(state).loading

export const selectPlatformError = (state: RootState) => selectState(state).error

export const selectPlatformPagination = (state: RootState) => selectState(state).pagination
