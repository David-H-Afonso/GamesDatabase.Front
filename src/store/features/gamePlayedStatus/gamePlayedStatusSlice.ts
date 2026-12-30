import { createSlice } from '@reduxjs/toolkit'
import type { GamePlayedStatusState } from '@/models/store/GamePlayedStatusState'
import { environment } from '@/environments'
import {
	fetchPlayedStatuses,
	fetchActivePlayedStatuses,
	createPlayedStatus as createPlayedStatusThunk,
	updatePlayedStatus as updatePlayedStatusThunk,
	deletePlayedStatus as deletePlayedStatusThunk,
} from './thunk'

const initialState: GamePlayedStatusState = {
	playedStatuses: [],
	activePlayedStatuses: [],
	loading: false,
	error: null,
	pagination: {
		page: 1,
		pageSize: environment.pagination.defaultPageSize,
		totalCount: 0,
		totalPages: 0,
		hasNextPage: false,
		hasPreviousPage: false,
	},
}

const gamePlayedStatusSlice = createSlice({
	name: 'gamePlayedStatus',
	initialState,
	reducers: {},
	extraReducers: (builder) => {
		// fetch played statuses
		builder.addCase(fetchPlayedStatuses.pending, (state) => {
			state.loading = true
			state.error = null
		})
		builder.addCase(fetchPlayedStatuses.fulfilled, (state, action) => {
			state.loading = false
			state.playedStatuses = action.payload.data
			state.pagination = {
				page: action.payload.page,
				pageSize: action.payload.pageSize,
				totalCount: action.payload.totalCount,
				totalPages: action.payload.totalPages,
				hasNextPage: action.payload.hasNextPage,
				hasPreviousPage: action.payload.hasPreviousPage,
			}
		})
		builder.addCase(fetchPlayedStatuses.rejected, (state, action) => {
			state.loading = false
			state.error = action.payload as string
		})

		// fetch active
		builder.addCase(fetchActivePlayedStatuses.pending, (state) => {
			state.loading = true
			state.error = null
		})
		builder.addCase(fetchActivePlayedStatuses.fulfilled, (state, action) => {
			state.loading = false
			state.activePlayedStatuses = action.payload
		})
		builder.addCase(fetchActivePlayedStatuses.rejected, (state, action) => {
			state.loading = false
			state.error = action.payload as string
		})

		// create
		builder.addCase(createPlayedStatusThunk.pending, (state) => {
			state.loading = true
			state.error = null
		})
		builder.addCase(createPlayedStatusThunk.fulfilled, (state, action) => {
			state.loading = false
			state.playedStatuses.push(action.payload)
			if (action.payload.isActive) state.activePlayedStatuses.push(action.payload)
		})
		builder.addCase(createPlayedStatusThunk.rejected, (state, action) => {
			state.loading = false
			state.error = action.payload as string
		})

		// update
		builder.addCase(updatePlayedStatusThunk.pending, (state) => {
			state.loading = true
			state.error = null
		})
		builder.addCase(updatePlayedStatusThunk.fulfilled, (state, action) => {
			state.loading = false
			const updated = action.payload
			const idx = state.playedStatuses.findIndex((s) => s.id === updated.id)
			if (idx !== -1) state.playedStatuses[idx] = updated

			const activeIdx = state.activePlayedStatuses.findIndex((s) => s.id === updated.id)
			if (updated.isActive && activeIdx === -1) {
				state.activePlayedStatuses.push(updated)
			} else if (!updated.isActive && activeIdx !== -1) {
				state.activePlayedStatuses.splice(activeIdx, 1)
			} else if (updated.isActive && activeIdx !== -1) {
				state.activePlayedStatuses[activeIdx] = updated
			}
		})
		builder.addCase(updatePlayedStatusThunk.rejected, (state, action) => {
			state.loading = false
			state.error = action.payload as string
		})

		// delete
		builder.addCase(deletePlayedStatusThunk.pending, (state) => {
			state.loading = true
			state.error = null
		})
		builder.addCase(deletePlayedStatusThunk.fulfilled, (state, action) => {
			state.loading = false
			const id = action.payload as number
			state.playedStatuses = state.playedStatuses.filter((s) => s.id !== id)
			state.activePlayedStatuses = state.activePlayedStatuses.filter((s) => s.id !== id)
		})
		builder.addCase(deletePlayedStatusThunk.rejected, (state, action) => {
			state.loading = false
			state.error = action.payload as string
		})
	},
})

export default gamePlayedStatusSlice.reducer
