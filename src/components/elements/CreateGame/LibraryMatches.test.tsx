import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import i18n from '@/i18n'
import { LibraryMatches } from './LibraryMatches'

const getGames = vi.hoisted(() => vi.fn())
vi.mock('@/services/GamesService/GamesService', () => ({ getGames }))
const auth = { user: { id: 1, username: 'Fixture', role: 'Standard' }, token: 'fixture', refreshToken: null, isAuthenticated: true, loading: false, error: null } as const

describe('matches shown while adding a game', () => {
	beforeEach(async () => {
		getGames.mockReset()
		await i18n.changeLanguage('en')
	})

	it('asks for the same whole title and lists what the library already has', async () => {
		getGames.mockResolvedValue({ data: [createGame({ id: 7, name: 'lily’s world XD', platformName: 'Steam', statusName: 'Playing' })] })
		renderWithProviders(<LibraryMatches name="lily's world XD " />, { preloadedState: { auth } })
		expect(await screen.findByRole('status')).toHaveTextContent('Same title already in your library: lily’s world XD · Steam, Playing. You can still add it.')
		expect(getGames.mock.calls[0][0]).toMatchObject({ nameSearch: { includeTerms: ["lily's world XD"], matchType: 'exact' }, pageSize: 3 })
	})

	it('says nothing without matches and does not search a single letter', async () => {
		getGames.mockResolvedValue({ data: [] })
		renderWithProviders(<LibraryMatches name='x' />, { preloadedState: { auth } })
		renderWithProviders(<LibraryMatches name='Portal' />, { preloadedState: { auth } })
		await waitFor(() => expect(getGames).toHaveBeenCalledTimes(1))
		expect(screen.queryByRole('status')).not.toBeInTheDocument()
	})
})
