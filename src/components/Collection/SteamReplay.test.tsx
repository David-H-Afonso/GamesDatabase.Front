import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import type { SteamReplayYear } from '@/services/SteamService/steamReplays'
import { invalidateCollection } from '@/services/CollectionService/collectionEvents'
import i18n from '@/i18n'
import { SteamGameYears } from '@/components/elements/GameDetails/SteamGameYears'
import { SteamReplay } from './SteamReplay'

const service = vi.hoisted(() => ({ list: vi.fn(), import: vi.fn(), game: vi.fn(), add: vi.fn() }))
vi.mock('@/services/SteamService/steamReplays', () => ({ getSteamReplays: service.list, importSteamReplays: service.import }))
vi.mock('@/services/SteamService/SteamService', () => ({ steamService: { addStoreGame: service.add } }))
vi.mock('@/services/GamesService/GamesService', () => ({ getGameById: service.game }))
const playlists = vi.hoisted(() => ({ import: vi.fn(), list: vi.fn() }))
vi.mock('@/services/PlaylistService/PlaylistService', () => ({ importPlaylist: playlists.import, getPlaylists: playlists.list, addPlaylistGames: vi.fn() }))
vi.mock('@/services/PlaylistService/PlaylistGroupService', () => ({ getPlaylistGroups: async () => [] }))

const year = (value: number, hours: number): SteamReplayYear => ({
	year: value,
	fetchedAt: '2026-12-27T00:00:00Z',
	gameIds: { 620: 7 },
	replay: {
		seconds: hours * 3600,
		sessions: 5,
		newGames: 1,
		demos: 0,
		achievements: 12,
		rareAchievements: 2,
		gamesWithAchievements: 1,
		longestStreakDays: 29,
		streakStart: '2026-04-28',
		shares: { deck: 176, controller: 0, linux: 0, windows: 9824, mac: 0, vr: 0 },
		average: { games: 4, achievements: 10, streakDays: 6 },
		releases: { new: 10, recent: 42, classic: 48, recentYears: 7 },
		months: [
			{ month: 1, seconds: 3600, sessions: 3, games: { 400: 3600 } },
			{ month: 2, seconds: (hours - 1) * 3600, sessions: 2, games: { 620: (hours - 1) * 3600 } },
		],
		games: [
			{ appId: 620, name: 'Portal 2', seconds: (hours - 1) * 3600, sessions: 4, isNew: false, isDemo: false },
			{ appId: 400, name: null, seconds: 3600, sessions: 1, isNew: true, isDemo: false },
		],
	},
})
const onOpen = vi.fn()
const show = (steamId: string | undefined = '76561198000000001') =>
	renderWithProviders(<SteamReplay onOpen={onOpen} />, {
		preloadedState: {
			auth: { user: { id: 1, username: 'Replay fixture', role: 'Standard', steamId }, token: 'x', refreshToken: null, isAuthenticated: true, loading: false, error: null },
		} as never,
	})

describe('SteamReplay', () => {
	beforeEach(async () => {
		vi.resetAllMocks()
		await i18n.changeLanguage('es')
	})

	it('brings the shared years and says how to get the others', async () => {
		service.list.mockResolvedValueOnce([]).mockResolvedValue([year(2026, 1509)])
		service.import.mockResolvedValue([
			{ year: 2026, status: 'saved' },
			{ year: 2025, status: 'notShared' },
			{ year: 2024, status: 'failed' },
		])
		show()
		await userEvent.click(await screen.findByRole('button', { name: 'Traer mis Replays' }))
		expect(await screen.findByText('Tu 2026 en Steam')).toBeVisible()
		expect(screen.getByText('1509 h')).toBeVisible()
		// The help stays out of the way until it is asked for.
		expect(screen.queryByText(/Steam solo lo da si es público/)).not.toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Falta 1 año' }))
		expect(screen.getByText(/Steam solo lo da si es público/)).toBeVisible()
		expect(screen.getByRole('link', { name: 'Abrir 2025' })).toHaveAttribute('href', 'https://store.steampowered.com/yearinreview/76561198000000001/2025')
		expect(screen.getByText(/Steam no ha respondido para 2024/)).toBeVisible()
	})

	it('goes from the year to a month, to another year and to the game in GDB', async () => {
		service.list.mockResolvedValue([year(2026, 11), year(2024, 3)])
		const game = createGame({ id: 7, name: 'Portal 2' })
		service.game.mockResolvedValue(game)
		show()
		expect(await screen.findByText('1 nuevo para ti · media 4')).toBeVisible()
		expect(screen.getByRole('link', { name: /^Juego de Steam 400/ })).toHaveAttribute('href', 'https://store.steampowered.com/app/400/')
		await userEvent.click(screen.getByRole('button', { name: /^enero/ }))
		expect(screen.getByRole('heading', { name: 'A qué jugaste en enero' })).toBeVisible()
		expect(screen.queryByText('Portal 2')).not.toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Todo el año' }))
		const row = screen.getByRole('button', { name: /^Portal 2/ })
		expect(within(row).getByText('10 h')).toBeVisible()
		await userEvent.click(row)
		await waitFor(() => expect(onOpen).toHaveBeenCalledWith(game))
		await userEvent.click(screen.getByText('2024'))
		expect(await screen.findByText('Tu 2024 en Steam')).toBeVisible()
	})

	it('adds a game that GDB does not have, without leaving the list', async () => {
		const before = year(2026, 11)
		before.replay.games.push(
			{ appId: 70, name: 'Half-Life', seconds: 1800, sessions: 2, isNew: true, isDemo: false },
			{ appId: 71, name: 'Some demo', seconds: 60, sessions: 1, isNew: true, isDemo: true }
		)
		service.list.mockResolvedValue([before])
		service.add.mockRejectedValueOnce(new Error('busy')).mockImplementationOnce(async () => {
			service.list.mockResolvedValue([{ ...before, gameIds: { 620: 7, 70: 9 } }])
			invalidateCollection()
			return { appId: 70, name: 'Half-Life', gdbGameId: 9, action: 'created' }
		})
		show()
		// Nor the nameless game nor the demo can be added; all of them lead to Steam.
		await userEvent.click(await screen.findByText('Sin añadir (1)'))
		expect(screen.queryByText('Portal 2')).not.toBeInTheDocument()
		expect(screen.getByRole('link', { name: /^Half-Life/ })).toHaveAttribute('href', 'https://store.steampowered.com/app/70/')
		await userEvent.click(screen.getByRole('button', { name: 'Añadir Half-Life a GDB' }))
		expect(await screen.findByText(/No se ha podido añadir Half-Life/)).toBeVisible()
		await userEvent.click(screen.getByRole('button', { name: 'Añadir Half-Life a GDB' }))
		expect(service.add).toHaveBeenLastCalledWith(70)
		expect(await screen.findByText('Half-Life ya está en GDB.')).toBeVisible()
		expect(await screen.findByText('Todos los juegos de este periodo están en GDB.')).toBeVisible()
		// Choosing a month keeps the filter.
		await userEvent.click(screen.getByRole('button', { name: /^enero/ }))
		expect(screen.getByRole('radio', { name: 'Sin añadir (0)' })).toBeChecked()
		await userEvent.click(screen.getByRole('button', { name: 'Todo el año' }))
		await userEvent.click(screen.getByText('Todos (4)'))
		expect(screen.getByRole('button', { name: /^Half-Life/ })).toBeVisible()
		expect(screen.getByRole('link', { name: 'Abrir Portal 2 en Steam' })).toHaveAttribute('href', 'https://store.steampowered.com/app/620/')
		service.game.mockResolvedValue(createGame({ id: 9, name: 'Half-Life' }))
		await userEvent.click(screen.getByRole('button', { name: 'Abrirlo' }))
		await waitFor(() => expect(service.game).toHaveBeenCalledWith(9))
	})

	it('makes a playlist with the most played games of the year', async () => {
		const played = year(2026, 40)
		played.replay.games = Array.from({ length: 14 }, (_, index) => ({
			appId: 100 + index,
			name: `Game ${index}`,
			seconds: 9000 - index,
			sessions: 1,
			isNew: false,
			isDemo: index === 13,
		}))
		played.gameIds = Object.fromEntries(played.replay.games.filter((_, index) => index !== 1).map((game) => [game.appId, game.appId + 1000]))
		service.list.mockResolvedValue([played])
		playlists.list.mockResolvedValue([])
		playlists.import.mockRejectedValueOnce(Object.assign(new Error('taken'), { status: 409 })).mockImplementation(async (data) => ({
			id: 5,
			name: data.name,
			items: data.games.map(({ gameId }: { gameId: number }) => ({ id: gameId, gameId, game: createGame({ id: gameId }) })),
		}))
		show()
		await userEvent.click(await screen.findByRole('button', { name: 'Crear playlist' }))
		const sheet = within(screen.getByRole('dialog', { name: 'Añadir a playlist' }))
		expect(sheet.getByRole('textbox')).toHaveValue('Steam 2026')
		expect(sheet.getByText(/^1 juego de este periodo no está en GDB/)).toBeVisible()
		await userEvent.click(sheet.getByRole('radio', { name: 'Top 10' }))
		await userEvent.click(sheet.getByRole('button', { name: 'Crear con 10 juegos' }))
		expect(await sheet.findByRole('alert')).toHaveTextContent('Ya tienes una playlist con ese nombre')
		await userEvent.type(sheet.getByRole('textbox'), ' top')
		await userEvent.click(sheet.getByRole('button', { name: 'Crear con 10 juegos' }))
		expect(await sheet.findByRole('status')).toHaveTextContent('«Steam 2026 top» creada con 10 juegos.')
		// In order of hours, without the demo and the game that GDB does not have.
		expect(playlists.import.mock.lastCall![0]).toMatchObject({
			name: 'Steam 2026 top',
			games: [100, 102, 103, 104, 105, 106, 107, 108, 109, 110].map((id) => ({ gameId: id + 1000 })),
		})
	})

	it('shows in the game the years and months it was played', async () => {
		service.list.mockResolvedValue([year(2026, 11), year(2024, 3)])
		renderWithProviders(<SteamGameYears appId={620} />, {
			preloadedState: {
				auth: { user: { id: 1, username: 'Replay fixture', role: 'Standard' }, token: 'x', refreshToken: null, isAuthenticated: true, loading: false, error: null },
			} as never,
		})
		const rows = await screen.findAllByRole('listitem')
		expect(rows.map((row) => row.textContent)).toEqual(['20264 sesiones · feb10 h', '20244 sesiones · feb2 h'])
	})

	it('keeps what it had when Steam cannot be read, and asks to link the account first', async () => {
		service.list.mockResolvedValue([year(2026, 11)])
		service.import.mockRejectedValue(new Error('offline'))
		const { unmount } = show()
		await userEvent.click(await screen.findByRole('button', { name: 'Actualizar desde Steam' }))
		expect(await screen.findByRole('alert')).toHaveTextContent('No se han podido leer')
		expect(screen.getByText('Tu 2026 en Steam')).toBeVisible()
		unmount()
		service.list.mockResolvedValue([])
		show('')
		expect(await screen.findByRole('link', { name: 'Vincular Steam' })).toHaveAttribute('href', '/admin/steam')
	})
})
