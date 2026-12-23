import type { RootState } from '@/store'
import type { GamePlatformState } from '@/models/store/GamePlatformState'

const selectState = (state: RootState) => state.gamePlatform as GamePlatformState

export const selectPlatforms = (state: RootState) => selectState(state).platforms

export const selectActivePlatforms = (state: RootState) => selectState(state).activePlatforms

export const selectPlatformLoading = (state: RootState) => selectState(state).loading

export const selectPlatformError = (state: RootState) => selectState(state).error

export const selectPlatformPagination = (state: RootState) => selectState(state).pagination

export const selectPlatformFilters = (state: RootState) => selectState(state).filters

export const selectPlatformState = (state: RootState) => selectState(state)

export const selectPlatformById = (state: RootState, id: number) => selectState(state).platforms.find((p) => p.id === id) || null
