import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Playlist, PlaylistSummary } from '@/models/api/Playlist'
import { getCollectionFocus, getPlaylistShelves } from './PlaylistCollectionService'

const mocks = vi.hoisted(() => ({ lists: vi.fn(), detail: vi.fn(), fetch: vi.fn() }))
vi.mock('@/utils/customFetch', () => ({ customFetch: mocks.fetch }))
vi.mock('@/services/PlaylistService/PlaylistService', () => ({ getPlaylists: mocks.lists, getPlaylistById: mocks.detail }))
const summary = (id: number, name = `List ${id}`, automatic = false) => ({ id, name, isAutomatic: automatic, gameCount: 0, sortOrder: id }) as PlaylistSummary
const detail = (item: PlaylistSummary): Playlist => ({ ...item, createdAt: '2026-11-25', items: [] })

describe('collection playlist reads', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mocks.detail.mockImplementation(async (id) => detail(summary(id)))
	})
	it('reads the exact selected manual Focus without creating or syncing anything', async () => {
		mocks.lists.mockResolvedValue([summary(1, 'Focus'), summary(2, 'User choice')])
		const signal = new AbortController().signal
		expect((await getCollectionFocus(2, signal))?.id).toBe(2)
		expect(mocks.detail).toHaveBeenCalledExactlyOnceWith(2, signal)
	})
	it('reads every shelf at once and gives each one its games in order', async () => {
		const [first, second] = [
			{ id: 25, name: 'First' },
			{ id: 26, name: 'Second' },
		]
		mocks.fetch.mockResolvedValue({
			shelves: [
				{ playlist: summary(5), gameIds: [26, 25] },
				{ playlist: summary(1, 'Automatic', true), gameIds: [25, 99] },
				{ playlist: summary(2), gameIds: [] },
			],
			games: [first, second],
		})
		const shelves = await getPlaylistShelves()
		expect(shelves.map((shelf) => [shelf.playlist.id, shelf.games])).toEqual([
			[5, [second, first]],
			[1, [first]],
			[2, []],
		])
		expect(mocks.fetch).toHaveBeenCalledOnce()
		expect(mocks.detail).not.toHaveBeenCalled()
	})
	it('returns no Focus instead of creating a list or accepting an automatic Focus', async () => {
		mocks.lists.mockResolvedValue([summary(1, 'Focus', true)])
		expect(await getCollectionFocus(null)).toBeNull()
		expect(mocks.detail).not.toHaveBeenCalled()
	})
	it('cancels before dispatching more reads and does not turn cancellation into an empty shelf', async () => {
		const controller = new AbortController()
		controller.abort()
		await expect(getPlaylistShelves(controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
		expect(mocks.fetch).not.toHaveBeenCalled()
	})
	it('rejects a late Focus response after cancellation even if a mocked provider ignores the signal', async () => {
		const controller = new AbortController()
		mocks.lists.mockResolvedValue([summary(1, 'Focus')])
		mocks.detail.mockImplementation(async () => {
			controller.abort()
			return detail(summary(1))
		})
		await expect(getCollectionFocus(null, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
	})
	it('rejects a malformed answer instead of showing an empty page', async () => {
		mocks.fetch.mockResolvedValue({ shelves: [{ gameIds: [] }], games: [] })
		await expect(getPlaylistShelves()).rejects.toThrow('Invalid playlist summary response')
	})
})
