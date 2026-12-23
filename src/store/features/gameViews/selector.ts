import type { RootState } from '@/store'

export const selectGameViews = (state: RootState) => state.gameViews.gameViews

export const selectPublicGameViews = (state: RootState) => state.gameViews.publicGameViews

export const selectCurrentGameView = (state: RootState) => state.gameViews.currentGameView

export const selectGameViewsLoading = (state: RootState) => state.gameViews.loading

export const selectGameViewsError = (state: RootState) => state.gameViews.error

export const selectGameViewsFilters = (state: RootState) => state.gameViews.filters

export const selectGameViewsState = (state: RootState) => state.gameViews

export const selectGameViewById = (id: number) => (state: RootState) =>
	state.gameViews.gameViews.find((view) => view.id === id) || state.gameViews.publicGameViews.find((view) => view.id === id)
