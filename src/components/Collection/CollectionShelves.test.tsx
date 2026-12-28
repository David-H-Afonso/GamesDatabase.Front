import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import type { PlaylistSummary } from '@/models/api/Playlist'
import i18n from '@/i18n'
import CollectionShelves from './CollectionShelves'

const mocks = vi.hoisted(() => ({ read: vi.fn(), open: vi.fn(), groups: vi.fn() }))
vi.mock('@/services/CollectionService/PlaylistCollectionService', () => ({ getPlaylistShelves: mocks.read }))
vi.mock('@/services/PlaylistService/PlaylistGroupService', () => ({ getPlaylistGroups: mocks.groups }))
vi.mock('./collectionDetailsContext', async (original) => ({
	...(await original<typeof import('./collectionDetailsContext')>()),
	useCollectionDetails: () => ({ open: mocks.open }),
}))
vi.mock('./CollectionGameDetailsLazy', () => ({ CollectionGameDetails: () => null }))
const auth = { user: { id: 1, username: 'test', role: 'Admin' }, token: 'test', refreshToken: null, isAuthenticated: true, loading: false, error: null } as const
const game = createGame({ id: 25, name: 'Real game', platformName: 'Steam' })
const playlist: PlaylistSummary = { id: 7, name: 'Manual list', isAutomatic: false, gameCount: 1, sortOrder: 1, updatedAt: '' }
const shelf = (over: Partial<PlaylistSummary> = {}, games = [game]) => ({ playlist: { ...playlist, ...over }, games })

describe('playlist shelves', () => {
	beforeEach(async () => {
		mocks.read.mockReset()
		mocks.open.mockReset()
		mocks.groups.mockResolvedValue([])
		await i18n.changeLanguage('en')
	})
	it('shows the real list, its games and the full count', async () => {
		mocks.read.mockResolvedValue([shelf({ gameCount: 30 })])
		renderWithProviders(<CollectionShelves />, { preloadedState: { auth } })
		expect(await screen.findByRole('link', { name: 'Manual list' })).toHaveAttribute('href', '/playlists/7')
		expect(screen.getByRole('region', { name: 'Games in Manual list' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Open Manual list playlist' })).toHaveTextContent('29 more')
		await userEvent.click(screen.getByRole('button', { name: /Real game/ }))
		expect(mocks.open).toHaveBeenCalledWith(game)
	})
	it('groups the shelves by folder and narrows them by folder or by name', async () => {
		mocks.groups.mockResolvedValue([{ id: 3, name: 'Sagas', sortOrder: 1 }])
		mocks.read.mockResolvedValue([
			shelf({ id: 1, name: 'Alpha' }),
			shelf({ id: 2, name: 'Beta', groupId: 3 }),
			shelf({ id: 3, name: 'Gamma', groupId: 3 }),
			shelf({ id: 4, name: 'Delta' }),
		])
		renderWithProviders(<CollectionShelves />, { preloadedState: { auth } })
		const names = () => screen.getAllByRole('heading', { level: 3 }).map((title) => title.querySelector('a')?.textContent)
		await userEvent.click(await screen.findByRole('button', { name: /^Sagas/ }))
		expect(names()).toEqual(['Beta', 'Gamma'])
		await userEvent.type(screen.getByRole('searchbox'), 'gam')
		await waitFor(() => expect(names()).toEqual(['Gamma']))
	})
	it('keeps an empty list with a way to fill it', async () => {
		mocks.read.mockResolvedValue([shelf({ gameCount: 0 }, []), shelf({ id: 8, name: 'Rules', isAutomatic: true, gameCount: 0 }, [])])
		renderWithProviders(<CollectionShelves />, { preloadedState: { auth } })
		expect(await screen.findByRole('link', { name: 'Add games' })).toHaveAttribute('href', '/playlists/7')
		expect(screen.getByRole('link', { name: 'Review its rules' })).toHaveAttribute('href', '/playlists/8')
	})
	it('has an actionable empty state', async () => {
		mocks.read.mockResolvedValue([])
		renderWithProviders(<CollectionShelves />, { preloadedState: { auth } })
		expect(await screen.findByRole('link', { name: 'View playlists' })).toHaveAttribute('href', '/playlists')
	})
	it('keeps a load failure visible and recovers on retry', async () => {
		mocks.read.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([shelf()])
		renderWithProviders(<CollectionShelves />, { preloadedState: { auth } })
		expect(await screen.findByRole('alert')).toBeInTheDocument()
		expect(screen.queryByRole('link', { name: 'View playlists' })).not.toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
		expect(await screen.findByRole('link', { name: 'Manual list' })).toBeInTheDocument()
	})
})
