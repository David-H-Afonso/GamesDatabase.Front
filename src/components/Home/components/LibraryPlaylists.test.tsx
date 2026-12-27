import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import i18n from '@/i18n'
import { LibraryPlaylists } from './LibraryPlaylists'

const mocks = vi.hoisted(() => ({ lists: vi.fn(), groups: vi.fn() }))
vi.mock('@/services/PlaylistService/PlaylistService', () => ({ getPlaylists: mocks.lists }))
vi.mock('@/services/PlaylistService/PlaylistGroupService', () => ({ getPlaylistGroups: mocks.groups }))
const auth = { user: { id: 1, username: 'Fixture', role: 'Standard' }, token: 'x', refreshToken: null, isAuthenticated: true, loading: false, error: null } as const
const list = (id: number, name: string, values: object = {}) => ({ id, name, isAutomatic: true, sortOrder: id, gameCount: id, updatedAt: '', ...values })
const Where = () => <output>{useLocation().pathname}</output>
const show = () =>
	renderWithProviders(
		<>
			<LibraryPlaylists />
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
		const select = screen.getByRole('combobox', { name: 'Go to a playlist…' })
		expect(within(within(select).getByRole('group', { name: 'Years' })).getByRole('option')).toHaveTextContent('GOTY 2026 (4)')
		await userEvent.selectOptions(select, '1')
		expect(screen.getByRole('status')).toHaveTextContent('/playlists/1')
	})
	it('takes no room without playlists', async () => {
		mocks.lists.mockResolvedValue([])
		show()
		await waitFor(() => expect(mocks.lists).toHaveBeenCalled())
		expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
	})
})
