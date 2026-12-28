import type { Playlist, PlaylistSummary } from '@/models/api/Playlist'
import { getPlaylists, getPlaylistById } from '@/services/PlaylistService/PlaylistService'
import { customFetch } from '@/utils/customFetch'
import { environment } from '@/environments'
import type { Game } from '@/models/api/Game'
import { resolveFocusPlaylist } from '@/utils/focusPlaylist'

export interface PlaylistShelf {
	playlist: PlaylistSummary
	/** Only the first ones; the summary has the full count. */
	games: Game[]
}

export const playlistSummaries = (value: PlaylistSummary[]): PlaylistSummary[] => {
	if (
		!Array.isArray(value) ||
		value.some((item) => !item || !Number.isSafeInteger(item.id) || item.id <= 0 || typeof item.name !== 'string' || typeof item.isAutomatic !== 'boolean')
	)
		throw new Error('Invalid playlist summary response')
	return value
}

const ensureActive = (signal?: AbortSignal) => {
	if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
}

const playlistDetail = (value: Playlist, expectedId?: number): Playlist => {
	if (
		!value ||
		!Number.isSafeInteger(value.id) ||
		value.id <= 0 ||
		(expectedId != null && value.id !== expectedId) ||
		typeof value.isAutomatic !== 'boolean' ||
		!Array.isArray(value.items) ||
		value.items.some((item) => !item || !Number.isSafeInteger(item.id) || item.id <= 0 || !item.game || item.game.id !== item.gameId || typeof item.game.name !== 'string')
	)
		throw new Error('Invalid manual playlist response')
	return value
}

export const manualPlaylist = (value: Playlist, expectedId?: number): Playlist => {
	const result = playlistDetail(value, expectedId)
	if (result.isAutomatic) throw new Error('Invalid manual playlist response')
	return result
}

/** Same selection as the Focus screen, without mounting its player-data sync effect. */
export const getCollectionFocus = async (savedId: number | null, signal?: AbortSignal): Promise<Playlist | null> => {
	ensureActive(signal)
	const selected = resolveFocusPlaylist(playlistSummaries(await getPlaylists(signal)), savedId)
	ensureActive(signal)
	if (!selected) return null
	const result = await getPlaylistById(selected.id, signal)
	ensureActive(signal)
	return manualPlaylist(result, selected.id)
}

/** All owned playlists with their first covers, read at once. */
export const getPlaylistShelves = async (signal?: AbortSignal): Promise<PlaylistShelf[]> => {
	ensureActive(signal)
	const result = await customFetch<{ shelves: { playlist: PlaylistSummary; gameIds: number[] }[]; games: Game[] }>(environment.apiRoutes.playlists.shelves, {
		method: 'GET',
		baseURL: environment.baseUrl,
		signal,
	})
	ensureActive(signal)
	if (!Array.isArray(result?.shelves) || !Array.isArray(result.games)) throw new Error('Invalid shelves response')
	playlistSummaries(result.shelves.map((shelf) => shelf?.playlist))
	const games = new Map(result.games.map((game) => [game.id, game]))
	return result.shelves.map(({ playlist, gameIds }) => ({ playlist, games: gameIds.map((id) => games.get(id)).filter((game): game is Game => Boolean(game)) }))
}
