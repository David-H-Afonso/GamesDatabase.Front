import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Playlist } from '@/models/api/Playlist'
import type { PlaylistState } from '@/models/store/PlaylistState'
import {
	addPlaylistItemThunk,
	createPlaylistThunk,
	deletePlaylistThunk,
	fetchPlaylistById,
	fetchPlaylists,
	importPlaylistThunk,
	removePlaylistItemThunk,
	reorderPlaylistItemsThunk,
	reorderPlaylistsThunk,
	updatePlaylistThunk,
} from './thunk'

const initialState: PlaylistState = { playlists: [], currentPlaylist: null, loading: false, error: null, reordering: false }

const playlistSlice = createSlice({
	name: 'playlists',
	initialState,
	reducers: {
		setCurrentPlaylist: (state, action: PayloadAction<Playlist | null>) => {
			state.currentPlaylist = action.payload
			state.currentPlaylistRequestId = undefined
			state.loading = Boolean(state.playlistsRequestId)
		},
		refreshCurrentPlaylist: (state, action: PayloadAction<Playlist>) => {
			if (!state.currentPlaylistRequestId && state.currentPlaylist?.id === action.payload.id) state.currentPlaylist = action.payload
		},
		setPlaylists: (state, action: PayloadAction<PlaylistState['playlists']>) => {
			state.playlists = action.payload
		},
		playlistPinned: (state, action: PayloadAction<{ id: number; pinned: boolean }>) => {
			const { id, pinned } = action.payload
			for (const playlist of [state.currentPlaylist, ...state.playlists]) if (playlist?.id === id) playlist.pinned = pinned
		},
		resetState: () => initialState,
	},
	extraReducers: (builder) => {
		builder
			.addCase(fetchPlaylists.pending, (state, action) => {
				state.loading = true
				state.error = null
				state.playlistsRequestId = action.meta.requestId
			})
			.addCase(fetchPlaylists.fulfilled, (state, action) => {
				if (state.playlistsRequestId !== action.meta.requestId) return
				state.playlistsRequestId = undefined
				state.loading = Boolean(state.currentPlaylistRequestId)
				state.playlists = action.payload
			})
			.addCase(fetchPlaylists.rejected, (state, action) => {
				if (state.playlistsRequestId !== action.meta.requestId) return
				state.playlistsRequestId = undefined
				state.loading = Boolean(state.currentPlaylistRequestId)
				state.error = action.payload as string
			})
			.addCase(fetchPlaylistById.pending, (state, action) => {
				state.loading = true
				state.error = null
				state.currentPlaylistRequestId = action.meta.requestId
			})
			.addCase(fetchPlaylistById.fulfilled, (state, action) => {
				if (state.currentPlaylistRequestId !== action.meta.requestId) return
				state.currentPlaylistRequestId = undefined
				state.loading = Boolean(state.playlistsRequestId)
				state.currentPlaylist = action.payload
			})
			.addCase(fetchPlaylistById.rejected, (state, action) => {
				if (state.currentPlaylistRequestId !== action.meta.requestId) return
				state.currentPlaylistRequestId = undefined
				state.loading = Boolean(state.playlistsRequestId)
				state.error = action.payload as string
			})
			.addCase(createPlaylistThunk.fulfilled, (state, action) => {
				state.playlists.push(action.payload)
			})
			.addCase(updatePlaylistThunk.fulfilled, (state, action) => {
				const item = action.payload
				const index = state.playlists.findIndex((playlist) => playlist.id === item.id)
				if (index !== -1) state.playlists[index] = item
				if (state.currentPlaylist?.id === item.id) state.currentPlaylist = { ...state.currentPlaylist, ...item }
			})
			.addCase(deletePlaylistThunk.fulfilled, (state, action) => {
				state.playlists = state.playlists.filter((item) => item.id !== action.payload)
				if (state.currentPlaylist?.id === action.payload) state.currentPlaylist = null
			})
			.addCase(reorderPlaylistsThunk.fulfilled, (state, action) => {
				state.playlists = action.payload.map((id) => state.playlists.find((item) => item.id === id)!).filter(Boolean)
			})
			.addCase(addPlaylistItemThunk.fulfilled, (state, action) => {
				if (state.currentPlaylist?.id === action.meta.arg.id) state.currentPlaylist = action.payload
			})
			.addCase(removePlaylistItemThunk.fulfilled, (state, action) => {
				if (state.currentPlaylist?.id === action.meta.arg.id) state.currentPlaylist = action.payload
			})
			.addCase(reorderPlaylistItemsThunk.fulfilled, (state, action) => {
				state.reordering = false
				if (state.currentPlaylist?.id !== action.meta.arg.id) return
				const items = new Map(state.currentPlaylist.items.map((item) => [item.id, item]))
				if (items.size !== action.payload.length || action.payload.some((id) => !items.has(id))) return
				state.currentPlaylist.items = action.payload.map((id, position) => ({ ...items.get(id)!, position }))
			})
			.addCase(importPlaylistThunk.fulfilled, (state, action) => {
				state.playlists.push(action.payload)
			})
			.addCase(reorderPlaylistItemsThunk.pending, (state) => {
				state.reordering = true
				state.error = null
			})
			.addCase(reorderPlaylistItemsThunk.rejected, (state, action) => {
				state.reordering = false
				state.error = action.payload as string
			})
			.addMatcher(
				(action) =>
					action.type.startsWith('playlists/') && action.type.endsWith('/rejected') && ![fetchPlaylistById.rejected.type, fetchPlaylists.rejected.type].includes(action.type),
				(state, action: any) => {
					// A taken name is shown by the form that sent it, not by the page behind.
					if (/^playlists\/(create|update|import)\//.test(action.type) && String(action.payload).includes('HTTP 409')) return
					state.error = action.payload as string
				}
			)
	},
})

export const { setCurrentPlaylist, refreshCurrentPlaylist, playlistPinned, setPlaylists, resetState } = playlistSlice.actions
export default playlistSlice.reducer
