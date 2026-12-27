import { customFetch } from '@/utils/customFetch'
import { environment } from '@/environments'
import type { Playlist, PlaylistFit, PlaylistCreateDto, PlaylistSummary, PlaylistUpdateDto, PlaylistTransfer, PlaylistRules, PlaylistPreview } from '@/models/api/Playlist'
import { collectionChanged } from '@/services/CollectionService/collectionEvents'

const BASE = environment.apiRoutes.playlists

export const getPlaylists = (signal?: AbortSignal) => customFetch<PlaylistSummary[]>(BASE.base, { method: 'GET', baseURL: environment.baseUrl, ...(signal ? { signal } : {}) })
export const getPlaylistById = (id: number, signal?: AbortSignal) =>
	customFetch<Playlist>(BASE.byId(id), { method: 'GET', baseURL: environment.baseUrl, ...(signal ? { signal } : {}) })
export const createPlaylist = (data: PlaylistCreateDto) => customFetch<Playlist>(BASE.create, { method: 'POST', body: data, baseURL: environment.baseUrl }).then(collectionChanged)
export const duplicatePlaylist = (id: number, name: string) =>
	customFetch<Playlist>(BASE.duplicate(id), { method: 'POST', body: { name }, baseURL: environment.baseUrl }).then(collectionChanged)
export const updatePlaylist = (id: number, data: PlaylistUpdateDto) =>
	customFetch<Playlist>(BASE.update(id), { method: 'PUT', body: data, baseURL: environment.baseUrl }).then(collectionChanged)
export const deletePlaylist = (id: number) => customFetch<void>(BASE.delete(id), { method: 'DELETE', baseURL: environment.baseUrl }).then(collectionChanged)
export const reorderPlaylists = (orderedIds: number[]) =>
	customFetch<void>(BASE.reorder, { method: 'POST', body: { orderedIds }, baseURL: environment.baseUrl }).then(collectionChanged)
export const setPlaylistPinned = (id: number, pinned: boolean) => customFetch<void>(BASE.pin(id), { method: 'PUT', body: { pinned }, baseURL: environment.baseUrl })
export const recordPlaylistOpened = (id: number) => customFetch<void>(BASE.opened(id), { method: 'POST', baseURL: environment.baseUrl })
/** Whether a game belongs in an automatic playlist and, if not, what is missing. */
export const getPlaylistFit = (id: number, gameId: number) => customFetch<PlaylistFit>(BASE.fit(id, gameId), { method: 'GET', baseURL: environment.baseUrl })
export interface AddPlaylistItemOptions {
	/** Changes the game to this status, so that it meets the rules of an automatic playlist. */
	statusId?: number
	/** Keeps the game in an automatic playlist by hand, whatever its rules say. */
	alwaysInclude?: boolean
}
export const addPlaylistItem = (id: number, gameId: number, options: AddPlaylistItemOptions = {}) =>
	customFetch<Playlist>(BASE.items(id), { method: 'POST', body: { gameId, ...options }, baseURL: environment.baseUrl }).then(collectionChanged)
/** Games already in the playlist stay where they are. */
export const addPlaylistGames = (id: number, gameIds: number[]) =>
	customFetch<Playlist>(BASE.addGames(id), { method: 'POST', body: { gameIds }, baseURL: environment.baseUrl }).then(collectionChanged)
export const removePlaylistGames = (id: number, gameIds: number[]) =>
	customFetch<Playlist>(BASE.removeGames(id), { method: 'POST', body: { gameIds }, baseURL: environment.baseUrl }).then(collectionChanged)
export const removePlaylistItem = (id: number, itemId: number) =>
	customFetch<Playlist>(BASE.removeItem(id, itemId), { method: 'DELETE', baseURL: environment.baseUrl }).then(collectionChanged)
export const reorderPlaylistItems = (id: number, orderedIds: number[]) =>
	customFetch<void>(BASE.reorderItems(id), { method: 'POST', body: { orderedIds }, baseURL: environment.baseUrl }).then(collectionChanged)
export const exportPlaylist = (id: number, reference: 'id' | 'name') => customFetch<PlaylistTransfer>(BASE.export(id, reference), { method: 'GET', baseURL: environment.baseUrl })
export const importPlaylist = (data: PlaylistTransfer) => customFetch<Playlist>(BASE.import, { method: 'POST', body: data, baseURL: environment.baseUrl }).then(collectionChanged)
export const previewPlaylist = (rules: PlaylistRules, maxLength: number | null = null, previewCount = 5, signal?: AbortSignal) =>
	customFetch<PlaylistPreview>(BASE.preview, { method: 'POST', body: { rules, maxLength, previewCount }, baseURL: environment.baseUrl, signal })
