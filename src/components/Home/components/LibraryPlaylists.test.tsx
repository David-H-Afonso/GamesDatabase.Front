import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import i18n from '@/i18n'
import { LibraryPlaylists } from './LibraryPlaylists'

const mocks = vi.hoisted(() => ({ lists: vi.fn(), groups: vi.fn(), opened: vi.fn().mockResolvedValue(undefined) }))
vi.mock('@/services/PlaylistService/PlaylistService', () => ({ getPlaylists: mocks.lists, recordPlaylistOpened: mocks.opened }))
vi.mock('@/services/PlaylistService/PlaylistGroupService', () => ({ getPlaylistGroups: mocks.groups }))
const auth = { user: { id: 1, username: 'Fixture', role: 'Standard' }, token: 'x', refreshToken: null, isAuthenticated: true, loading: false, error: null } as const
const list = (id: number, name: string, values: object = {}) => ({ id, name, isAutomatic: true, sortOrder: id, gameCount: id, updatedAt: '', ...values })
const Where = () => {
	const { pathname, search } = useLocation()
	return <output>{pathname + search}</output>
}
const show = (current?: number) =>
	renderWithProviders(
		<>
			<LibraryPlaylists current={current} />
			<Where />
		</>,
		{ preloadedState: { auth }, route: '/library' }
	)

describe('playlists from the library', () => {
	beforeEach(async () => {
		await i18n.changeLanguage('en')
		mocks.groups.mockResolvedValue([{ id: 1, name: 'Years', sortOrder: 1 }])
	})
	it('puts the pinned ones before the last opened and lists the rest by folder', async () => {
		mocks.lists.mockResolvedValue([
			list(1, 'Never opened'),
			list(2, 'Opened long ago', { lastOpenedAt: '2026-01-01T00:00:00Z' }),
			list(3, 'Opened today', { lastOpenedAt: '2026-12-27T00:00:00Z' }),
			list(4, 'GOTY 2026', { pinned: true, groupId: 1 }),
		])
		show()
		await waitFor(() => expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['GOTY 2026', 'Opened today', 'Opened long ago']))
		await userEvent.click(screen.getByRole('button', { name: 'Filter by playlist' }))
		const dialog = within(screen.getByRole('dialog', { name: 'Filter by playlist' }))
		expect(within(dialog.getByRole('region', { name: 'Years' })).getByRole('button')).toHaveTextContent('GOTY 20264')
		await userEvent.type(dialog.getByRole('searchbox'), 'NÉVER')
		expect(dialog.getAllByRole('button', { name: /opened/i })).toHaveLength(1)
		await userEvent.click(dialog.getByRole('button', { name: /Never opened/ }))
		expect(screen.getByRole('status')).toHaveTextContent('/library?playlist=1')
	})
	it('adds the pinned and last opened ones on top when there are many', async () => {
		mocks.lists.mockResolvedValue([
			...Array.from({ length: 8 }, (_, index) => list(index + 10, `List ${index}`)),
			list(2, 'Opened', { lastOpenedAt: '2026-01-01T00:00:00Z' }),
			list(4, 'GOTY 2026', { pinned: true, groupId: 1 }),
		])
		show()
		await userEvent.click(await screen.findByRole('button', { name: 'Filter by playlist' }))
		const dialog = within(screen.getByRole('dialog'))
		expect(dialog.getAllByRole('region').map((region) => within(region).getByRole('heading').textContent)).toEqual(['Pinned', 'Recently opened', 'Years', 'Ungrouped'])
	})
	it('says which playlist filters the library, and how to open it or go back to everything', async () => {
		mocks.lists.mockResolvedValue([list(1, 'Backlog'), list(4, 'GOTY 2026', { pinned: true })])
		show(4)
		const applied = within(await screen.findByRole('group', { name: 'Library filtered by a playlist' }))
		expect(await applied.findByText('GOTY 2026')).toBeInTheDocument()
		expect(applied.getByRole('link', { name: 'Open playlist' })).toHaveAttribute('href', '/playlists/4')
		expect(mocks.opened).toHaveBeenCalledWith(4)
		await userEvent.click(applied.getByRole('link', { name: 'Whole library' }))
		expect(screen.getByRole('status')).toHaveTextContent(/^\/library$/)
	})
	it('takes no room without playlists', async () => {
		mocks.lists.mockResolvedValue([])
		show()
		await waitFor(() => expect(mocks.lists).toHaveBeenCalled())
		expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
	})
})
