import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/mocks/server'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import type { Game } from '@/models/api/Game'
import type { Playlist } from '@/models/api/Playlist'
import { blankPlaylistRules } from '@/utils/playlistRules'
import i18n from '@/i18n'
import Playlists from './Playlists'
import { GameMetadataContext } from '@/components/Collection/gameMetadataContext'
import { invalidateCollection } from '@/services/CollectionService/collectionEvents'

// Cards have independent tests; keep these journeys focused on real routes,
// Redux thunks, HTTP contracts, capacities and playlist mutations.
vi.mock('@/components/elements/GameCard/GameCard', () => ({
	GameCard: ({
		game,
		onGameUpdated,
		selecting,
		isSelected,
		onSelect,
	}: {
		game: Game
		onGameUpdated?: (game: Game) => void
		selecting?: boolean
		isSelected?: boolean
		onSelect?: (id: number, selected: boolean) => void
	}) => (
		<div data-testid='playlist-game-fixture'>
			{selecting && <input type='checkbox' aria-label={`Select ${game.name}`} checked={isSelected} onChange={(event) => onSelect?.(game.id, event.target.checked)} />}
			<strong>{game.name}</strong>
			<button type='button' onClick={() => onGameUpdated?.({ ...game, comment: 'Explicit fixture update' })}>
				Update {game.name} fixture
			</button>
		</div>
	),
}))
const API = 'https://localhost:7245/api'
const auth = { user: { id: 1, username: 'Playlist fixture', role: 'Standard' }, token: 'fixture', refreshToken: null, isAuthenticated: true, loading: false, error: null } as const
const first = createGame({ id: 51, name: 'First game', grade: 60, manualPlaytimeMinutes: 0, steamPlaytimeForever: 600 })
const second = createGame({ id: 52, name: 'Second game', grade: 90, manualPlaytimeMinutes: null, steamPlaytimeForever: 120 })
const outside = createGame({ id: 53, name: 'Outside game' })
const fixture = (values: Partial<Playlist> = {}): Playlist => ({
	id: 7,
	name: 'Personal playlist',
	description: 'My stored description',
	isAutomatic: false,
	sortOrder: 0,
	gameCount: 2,
	maxLength: 4,
	createdAt: '2026-11-25T12:00:00Z',
	updatedAt: '2026-11-25T12:00:00Z',
	items: [first, second].map((game, index) => ({ id: 101 + index, gameId: game.id, position: index, game })),
	...values,
})
let data: Playlist
let writes: Array<{ method: string; path: string; body?: unknown }>
const record = async (request: Request) => {
	const item = { method: request.method, path: new URL(request.url).pathname, body: request.method === 'DELETE' ? undefined : await request.json() }
	writes.push(item)
	return item.body as Record<string, any>
}
const renderPlaylist = async () => {
	const view = renderWithProviders(
		<Routes>
			<Route path='/playlists/:id?' element={<Playlists />} />
		</Routes>,
		{ preloadedState: { auth }, route: '/playlists/7' }
	)
	await screen.findByRole('heading', { name: data.name })
	await waitFor(() => expect(view.container.querySelector('.playlists-page')).toHaveAttribute('aria-busy', 'false'))
	return view
}
const openMenu = async (name = i18n.t('gallery.playlist.actions')) => {
	await userEvent.click(screen.getByRole('button', { name }))
	return within(screen.getByRole('dialog', { name }))
}
const openImport = async () => (await openMenu(i18n.t('gallery.playlist.libraryActions'))).getByRole('button', { name: i18n.t('playlists.import') })

describe('playlist journeys with isolated HTTP fixtures and real Redux state', () => {
	beforeEach(async () => {
		await i18n.changeLanguage('en')
		data = fixture()
		writes = []
		vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
		Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
		server.use(
			http.get(`${API}/playlists/groups`, () => HttpResponse.json([{ id: 1, name: 'Fixture folder', sortOrder: 1 }])),
			http.get(`${API}/playlists`, () => HttpResponse.json([{ ...data, items: undefined }])),
			http.get(`${API}/playlists/:id`, () => HttpResponse.json(data)),
			http.post(`${API}/playlists/:id/opened`, () => new HttpResponse(null, { status: 204 })),
			http.post(`${API}/playlists/:id/items`, async ({ request }) => {
				const body = await record(request)
				const game = [first, second, outside].find((game) => game.id === body.gameId)!
				data = { ...data, items: [...data.items, { id: 110, gameId: game.id, position: data.items.length, game }], gameCount: data.gameCount + 1 }
				return HttpResponse.json(data)
			}),
			http.delete(`${API}/playlists/:id/items/:itemId`, async ({ request, params }) => {
				await record(request)
				data = {
					...data,
					items: data.items.filter((item) => item.id !== Number(params.itemId)).map((item, index) => ({ ...item, position: index })),
					gameCount: data.gameCount - 1,
				}
				return HttpResponse.json(data)
			}),
			http.post(`${API}/playlists/:id/items/reorder`, async ({ request }) => {
				await record(request)
				return new HttpResponse(null, { status: 204 })
			}),
			http.get(`${API}/games`, () => HttpResponse.json({ data: [first, outside], page: 1, pageSize: 12, totalCount: 2, totalPages: 1 })),
			http.post(`${API}/playlists/preview`, () => HttpResponse.json({ totalMatches: 0, returnedCount: 0, games: [] })),
			http.post(`${API}/playlists`, async ({ request }) => {
				const body = await record(request)
				data = fixture({ ...body, id: 19, items: [], gameCount: 0 })
				return HttpResponse.json(data)
			}),
			http.put(`${API}/playlists/:id`, async ({ request }) => {
				const body = await record(request)
				data = { ...data, ...body }
				return HttpResponse.json(data)
			}),
			http.post(`${API}/playlists/:id/move`, async ({ request }) => {
				const body = await record(request)
				data = { ...data, groupId: body.groupId }
				return new HttpResponse(null, { status: 204 })
			}),
			http.post(`${API}/playlists/import`, async ({ request }) => {
				const body = await record(request)
				return HttpResponse.json(fixture({ name: body.name, id: 20 }))
			})
		)
	})
	afterEach(() => {
		vi.unstubAllGlobals()
		delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollIntoView
	})
	it('renders the canonical playlist without automatically adding games or changing their status', async () => {
		await renderPlaylist()
		expect(screen.getByText('First game', { selector: 'strong' })).toBeInTheDocument()
		expect(screen.getByText('Second game', { selector: 'strong' })).toBeInTheDocument()
		expect(writes).toEqual([])
	})
	it('changes presentation and view-only sort without writing playlist order', async () => {
		const { container, store } = await renderPlaylist()
		const user = userEvent.setup()
		await user.selectOptions(screen.getByRole('combobox', { name: i18n.t('gallery.library.order') }), 'grade')
		expect([...container.querySelectorAll('[data-testid="playlist-game-fixture"] strong')].map((node) => node.textContent)).toEqual(['Second game', 'First game'])
		await user.click(screen.getByRole('button', { name: i18n.t('playlists.views.row') }))
		expect(store.getState().theme.cardStyle).toBe('row')
		expect(writes).toEqual([])
	})
	it('keeps the cover density for this playlist and lets the owner restore the automatic layout', async () => {
		const user = userEvent.setup()
		const key = 'gdb.playlist-cover-columns.1.7'
		const view = await renderPlaylist()
		await user.click(screen.getByRole('button', { name: i18n.t('playlists.views.cover') }))
		await user.selectOptions(screen.getByLabelText('Covers per row'), '8')
		expect(view.container.querySelector('.playlist-games--cover')).toHaveStyle('--playlist-cover-columns: 8')
		expect(localStorage.getItem(key)).toBe('8')
		view.unmount()
		await renderPlaylist()
		await user.click(screen.getByRole('button', { name: i18n.t('playlists.views.cover') }))
		expect(screen.getByLabelText('Covers per row')).toHaveValue('8')
		await user.selectOptions(screen.getByLabelText('Covers per row'), '0')
		expect(localStorage.getItem(key)).toBeNull()
		expect(writes).toEqual([])
	})
	it('previews and saves GOTY as an automatic ranking for the chosen year', async () => {
		const previews: unknown[] = []
		server.use(
			http.post(`${API}/playlists/preview`, async ({ request }) => {
				previews.push(await request.json())
				return HttpResponse.json({ totalMatches: 2, returnedCount: 2, games: [second, first] })
			})
		)
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: 'New playlist' }))
		await user.click(screen.getByRole('button', { name: 'Use GOTY template' }))
		const year = screen.getByRole('spinbutton', { name: 'GOTY year' })
		await user.clear(year)
		await user.type(year, '2024')
		const rules = expect.objectContaining({ gotyYear: 2024, sortBy: 'EffectiveGrade', sortDescending: true })
		await waitFor(() => expect(previews).toContainEqual(expect.objectContaining({ rules })))
		await user.click(screen.getByRole('button', { name: 'Save playlist' }))
		await waitFor(() =>
			expect(writes).toEqual([
				{
					method: 'POST',
					path: '/api/playlists',
					body: expect.objectContaining({ name: 'GOTY 2024', isAutomatic: true, rules }),
				},
			])
		)
	})
	it('creates an automatic Games playlist for the chosen year and offers the same sorts as the view', async () => {
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: 'New playlist' }))
		await user.click(screen.getByRole('button', { name: 'Use Played in a year template' }))
		const year = screen.getByRole('spinbutton', { name: 'Year played' })
		await user.clear(year)
		await user.type(year, '2025')
		const sort = screen.getByRole('combobox', { name: i18n.t('gallery.rules.sortBy') })
		expect(sort).toHaveValue('EffectivePlayedDate')
		await user.selectOptions(sort, 'EffectiveGrade')
		await user.click(screen.getByRole('button', { name: 'Save playlist' }))
		await waitFor(() =>
			expect(writes).toEqual([
				{
					method: 'POST',
					path: '/api/playlists',
					body: expect.objectContaining({
						name: 'Games 2025',
						isAutomatic: true,
						rules: expect.objectContaining({ playedYear: 2025, sortBy: 'EffectiveGrade', sortDescending: true }),
					}),
				},
			])
		)
	})
	it('creates a release-year ranking with a selectable Metacritic or Steam sort', async () => {
		const previews: unknown[] = []
		server.use(
			http.post(`${API}/playlists/preview`, async ({ request }) => {
				previews.push(await request.json())
				return HttpResponse.json({ totalMatches: 1, returnedCount: 1, games: [first] })
			})
		)
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: 'New playlist' }))
		await user.click(screen.getByRole('button', { name: 'Use Release year template' }))
		const year = screen.getByRole('spinbutton', { name: 'Release year' })
		await user.clear(year)
		await user.type(year, '2025')
		const sort = screen.getByRole('combobox', { name: i18n.t('gallery.rules.sortBy') })
		expect(sort).toHaveValue('Metacritic')
		await user.selectOptions(sort, 'Steam')
		await waitFor(() => expect(previews).toContainEqual(expect.objectContaining({ rules: expect.objectContaining({ releaseYear: 2025, sortBy: 'Steam', sortDescending: true }) })))
		await user.click(screen.getByRole('button', { name: 'Save playlist' }))
		await waitFor(() =>
			expect(writes).toEqual([
				{
					method: 'POST',
					path: '/api/playlists',
					body: expect.objectContaining({
						name: 'Released in 2025',
						isAutomatic: true,
						rules: expect.objectContaining({ releaseYear: 2025, sortBy: 'Steam', sortDescending: true }),
					}),
				},
			])
		)
	})
	it('requires a title term for Saga and saves a release-ordered automatic playlist', async () => {
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: 'New playlist' }))
		await user.click(screen.getByRole('button', { name: 'Use Saga template' }))
		await user.type(screen.getByLabelText(i18n.t('playlists.name')), 'Final Fantasy saga')
		await user.click(screen.getByRole('button', { name: 'Save playlist' }))
		expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('gallery.templates.saga.help'))
		expect(writes).toEqual([])
		await user.type(screen.getByRole('searchbox', { name: 'Search in the name' }), 'Final Fantasy')
		await user.click(screen.getByRole('button', { name: 'Save playlist' }))
		await waitFor(() =>
			expect(writes).toEqual([
				{
					method: 'POST',
					path: '/api/playlists',
					body: expect.objectContaining({
						isAutomatic: true,
						rules: expect.objectContaining({ sortBy: 'Released', sortDescending: false, nameSearch: expect.objectContaining({ includeTerms: ['Final Fantasy'] }) }),
					}),
				},
			])
		)
	})
	it('creates an event lineup with the selected games in one ordered import', async () => {
		server.use(
			http.get(`${API}/games`, () => HttpResponse.json({ data: [first, second], page: 1, pageSize: 40, totalCount: 2, totalPages: 1 })),
			http.post(`${API}/playlists/import`, async ({ request }) => {
				const body = await record(request)
				data = fixture({ id: 20, name: body.name, items: [...data.items].reverse() })
				return HttpResponse.json(data)
			})
		)
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: 'New playlist' }))
		await user.click(screen.getByRole('button', { name: 'Use Event template' }))
		await user.type(screen.getByLabelText(i18n.t('playlists.name')), 'The Game Awards 2026')
		expect(screen.getByRole('button', { name: 'Save playlist' })).toBeDisabled()
		await user.click(screen.getByRole('button', { name: 'Choose games' }))
		const picker = () => within(screen.getByRole('dialog', { name: 'Choose games' }))
		await user.click(await picker().findByRole('checkbox', { name: /Second game/ }))
		await user.click(picker().getByRole('button', { name: 'Add 1 game' }))
		await user.click(screen.getByRole('button', { name: 'Choose games' }))
		expect(await picker().findByRole('checkbox', { name: /Second game/ })).toBeDisabled()
		await user.click(picker().getByRole('checkbox', { name: /First game/ }))
		// Applying a filter here must not save the playlist behind it.
		await user.click(picker().getByRole('button', { name: 'Filters' }))
		await user.click(screen.getByRole('button', { name: i18n.t('gallery.library.viewGames') }))
		await user.click(picker().getByRole('button', { name: 'Add 1 game' }))
		expect(writes).toEqual([])
		await user.click(screen.getByRole('button', { name: 'Save playlist' }))
		await waitFor(() =>
			expect(writes).toEqual([
				{
					method: 'POST',
					path: '/api/playlists/import',
					body: expect.objectContaining({ name: 'The Game Awards 2026', games: [{ gameId: 52 }, { gameId: 51 }] }),
				},
			])
		)
	})
	it('marks several games with the search and filters of the Library and adds them at once', async () => {
		const third = createGame({ id: 54, name: 'Another outside game' })
		const asked: URLSearchParams[] = []
		data = fixture({ maxLength: null })
		server.use(
			http.get(`${API}/games`, ({ request }) => {
				asked.push(new URL(request.url).searchParams)
				return HttpResponse.json({ data: [first, outside, third], page: 1, pageSize: 40, totalCount: 3, totalPages: 1 })
			}),
			http.post(`${API}/playlists/:id/items/batch`, async ({ request }) => {
				const body = await record(request)
				const added = [outside, third].filter((game) => body.gameIds.includes(game.id))
				data = { ...data, items: [...data.items, ...added.map((game, index) => ({ id: 110 + index, gameId: game.id, position: data.items.length + index, game }))] }
				return HttpResponse.json(data)
			})
		)
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: i18n.t('playlists.add') }))
		const sheet = within(screen.getByRole('dialog', { name: 'Add games' }))
		// Ready to type, and there are games to choose from before typing.
		expect(sheet.getByRole('searchbox')).toHaveFocus()
		expect(await sheet.findByRole('checkbox', { name: /First game.*Already added/ })).toBeDisabled()
		await user.keyboard('outside')
		await waitFor(() => expect(asked.at(-1)?.get('nameSearchJson')).toContain('outside'))
		expect(sheet.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
		await user.click(await sheet.findByRole('checkbox', { name: /Outside game/ }))
		await user.click(sheet.getByRole('checkbox', { name: /Another outside game/ }))
		expect(writes).toEqual([])
		await user.click(sheet.getByRole('button', { name: 'Add 2 games' }))
		await waitFor(() => expect(writes).toEqual([{ method: 'POST', path: '/api/playlists/7/items/batch', body: { gameIds: [53, 54] } }]))
		// The sheet stays open for more, with nothing marked.
		expect(await sheet.findByRole('checkbox', { name: /Outside game.*Already added/ })).toBeDisabled()
	})
	it('does not let more games be marked than the playlist has room for', async () => {
		data = fixture({ maxLength: 3 })
		server.use(
			http.get(`${API}/games`, () =>
				HttpResponse.json({ data: [outside, createGame({ id: 54, name: 'Another outside game' })], page: 1, pageSize: 40, totalCount: 2, totalPages: 1 })
			)
		)
		await renderPlaylist()
		await userEvent.click(screen.getByRole('button', { name: i18n.t('playlists.add') }))
		const sheet = within(screen.getByRole('dialog', { name: 'Add games' }))
		await userEvent.click(await sheet.findByRole('checkbox', { name: /Outside game/ }))
		expect(sheet.getByRole('checkbox', { name: /Another outside game/ })).toBeDisabled()
		expect(sheet.getByText('Only 1 more game fits in this playlist.')).toBeInTheDocument()
	})
	it('autofills, copies and removes several chosen games', async () => {
		const openBatch = vi.fn().mockReturnValue(true)
		server.use(
			http.get(`${API}/playlists`, () => HttpResponse.json([{ ...data, items: undefined }, fixture({ id: 8, name: 'Other list', items: [], gameCount: 0 })])),
			http.post(`${API}/playlists/:id/items/batch`, async ({ request }) => {
				await record(request)
				return HttpResponse.json(fixture({ id: 8, name: 'Other list' }))
			}),
			http.post(`${API}/playlists/:id/items/remove`, async ({ request }) => {
				const body = await record(request)
				data = { ...data, items: data.items.filter((item) => !body.gameIds.includes(item.gameId)) }
				return HttpResponse.json(data)
			})
		)
		const view = renderWithProviders(
			<GameMetadataContext.Provider value={{ openBatch } as never}>
				<Routes>
					<Route path='/playlists/:id?' element={<Playlists />} />
				</Routes>
			</GameMetadataContext.Provider>,
			{ preloadedState: { auth }, route: '/playlists/7' }
		)
		const user = userEvent.setup()
		await user.click(await screen.findByRole('button', { name: i18n.t('gallery.library.select') }))
		const toolbar = within(screen.getByRole('group', { name: i18n.t('gallery.bulkToolbar.label') }))
		await user.click(screen.getByRole('checkbox', { name: 'Select Second game' }))
		await user.click(toolbar.getByRole('button', { name: i18n.t('gallery.bulkToolbar.autofill') }))
		expect(openBatch).toHaveBeenCalledWith([{ id: 52, name: 'Second game' }], { overwrite: false })
		// What the background job saves appears by itself, and the selection is kept.
		data = { ...data, items: data.items.map((item) => ({ ...item, game: { ...item.game, comment: 'Filled' } })) }
		act(() => invalidateCollection())
		await waitFor(() => expect(view.store.getState().playlists.currentPlaylist?.items[0].game.comment).toBe('Filled'))
		expect(screen.getByRole('checkbox', { name: 'Select Second game' })).toBeChecked()

		await user.click(toolbar.getByRole('button', { name: i18n.t('gallery.library.selectVisible') }))
		await user.click(toolbar.getByRole('button', { name: i18n.t('gallery.playlist.addTo') }))
		const sheet = within(screen.getByRole('dialog', { name: i18n.t('gallery.playlist.addTo') }))
		await user.click(sheet.getByRole('radio', { name: i18n.t('gallery.playlist.targetExisting') }))
		const other = await sheet.findByRole('button', { name: /^Other list/ })
		expect(sheet.queryByRole('button', { name: /Personal playlist/ })).not.toBeInTheDocument()
		await user.click(other)
		expect(other).toHaveAttribute('aria-pressed', 'true')
		await user.click(sheet.getByRole('button', { name: 'Add 2 games' }))
		expect(await sheet.findByRole('status')).toHaveTextContent('2 games added to “Other list”.')
		expect(writes).toEqual([{ method: 'POST', path: '/api/playlists/8/items/batch', body: { gameIds: [51, 52] } }])
		await user.click(sheet.getAllByRole('button', { name: i18n.t('common.close') }).at(-1)!)

		await user.click(screen.getByRole('checkbox', { name: 'Select First game' }))
		await user.click(toolbar.getByRole('button', { name: i18n.t('gallery.playlist.removeSelected') }))
		expect(writes).toHaveLength(1)
		const confirm = within(screen.getByText(/It stays in your library/).closest<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog')!)
		await user.click(confirm.getByRole('button', { name: i18n.t('gallery.playlist.removeSelected') }))
		await waitFor(() => expect(screen.queryByText('Second game')).not.toBeInTheDocument())
		expect(writes.at(-1)).toEqual({ method: 'POST', path: '/api/playlists/7/items/remove', body: { gameIds: [52] } })
		expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
	})
	it('does not exceed the real saved capacity', async () => {
		data = fixture({ maxLength: 2 })
		await renderPlaylist()
		expect(screen.getByRole('button', { name: i18n.t('playlists.add') })).toBeDisabled()
		expect(writes).toEqual([])
	})
	const addToAutomatic = async (fit: object) => {
		data = fixture({ isAutomatic: true, name: 'Backlog', rules: { ...blankPlaylistRules(), statusIds: [1], favorite: true } })
		server.use(
			http.get(`${API}/playlists/7/fit/53`, () => HttpResponse.json(fit)),
			http.get(`${API}/gamestatus/active`, () => HttpResponse.json([{ id: 1, name: 'Eligible backlog', color: '#647b91', isActive: true }]))
		)
		const { store } = await renderPlaylist()
		act(() => store.dispatch({ type: 'gameStatus/fetchActiveStatuses/fulfilled', payload: [{ id: 1, name: 'Eligible backlog', color: '#647b91', isActive: true }] }))
		await userEvent.click(screen.getByRole('button', { name: i18n.t('playlists.add') }))
		const sheet = within(screen.getByRole('dialog', { name: 'Add games' }))
		await userEvent.click(await sheet.findByRole('button', { name: /Outside game/ }))
	}
	const fitDialog = async () => within(await screen.findByRole('dialog', { name: i18n.t('gallery.fit.title') }))
	it('says which condition a game misses and adds it by hand without changing the game', async () => {
		await addToAutomatic({ matches: false, excluded: false, statusIds: [], unmet: [['favorite']] })
		const dialog = await fitDialog()
		const conditions = dialog.getAllByRole('listitem').map((item) => item.textContent)
		expect(conditions).toEqual(['Statuses: Eligible backlog, met', 'Favorite: Yes, not met'])
		// No status would help, so none is offered.
		expect(dialog.queryByRole('combobox')).not.toBeInTheDocument()
		expect(writes).toEqual([])
		await userEvent.click(dialog.getByRole('button', { name: 'Add it anyway' }))
		await waitFor(() => expect(writes[0]).toMatchObject({ body: { gameId: 53, alwaysInclude: true } }))
		await waitFor(() => expect(screen.queryByRole('dialog', { name: i18n.t('gallery.fit.title') })).not.toBeInTheDocument())
	})
	it('changes the status only when that is chosen and is enough', async () => {
		await addToAutomatic({ matches: false, excluded: false, statusIds: [1], unmet: [['statusIds']] })
		const dialog = await fitDialog()
		expect(dialog.getByRole('combobox')).toHaveValue('1')
		await userEvent.click(dialog.getByRole('button', { name: 'Change status and add' }))
		await waitFor(() => expect(writes[0]).toMatchObject({ body: { gameId: 53, statusId: 1 } }))
	})
	it('adds straight away a game that already matches', async () => {
		await addToAutomatic({ matches: true, excluded: true, statusIds: [], unmet: [] })
		await waitFor(() => expect(writes[0]).toMatchObject({ body: { gameId: 53 } }))
		expect(screen.queryByRole('dialog', { name: i18n.t('gallery.fit.title') })).not.toBeInTheDocument()
	})
	it('pins, and goes back when it cannot be saved', async () => {
		const pins: unknown[] = []
		server.use(
			http.put(`${API}/playlists/7/pin`, async ({ request }) => {
				pins.push(await request.json())
				return new HttpResponse(null, { status: pins.length > 1 ? 500 : 204 })
			})
		)
		await renderPlaylist()
		const pin = screen.getByRole('button', { name: 'Pin to the top' })
		await userEvent.click(pin)
		await waitFor(() => expect(pins).toEqual([{ pinned: true }]))
		expect(pin).toHaveAttribute('aria-pressed', 'true')
		await userEvent.click(pin)
		await waitFor(() => expect(pins).toHaveLength(2))
		await waitFor(() => expect(pin).toHaveAttribute('aria-pressed', 'true'))
	})
	it('deletes from the sidebar the list of that row, not the open one', async () => {
		const other = fixture({ id: 9, name: 'Another list' })
		server.use(
			http.get(`${API}/playlists`, () => HttpResponse.json([data, other].map((list) => ({ ...list, items: undefined })))),
			http.delete(`${API}/playlists/:id`, async ({ request }) => {
				await record(request)
				return new HttpResponse(null, { status: 204 })
			})
		)
		await renderPlaylist()
		await userEvent.click((await openMenu(`${i18n.t('playlists.options')}: Another list`)).getByRole('button', { name: 'Delete' }))
		const confirm = within(screen.getByRole('alertdialog'))
		expect(confirm.getByText(/Another list/)).toBeInTheDocument()
		await userEvent.click(confirm.getByRole('button', { name: 'Delete' }))
		await waitFor(() => expect(writes).toEqual([expect.objectContaining({ method: 'DELETE', path: '/api/playlists/9' })]))
		expect(screen.getByRole('heading', { name: 'Personal playlist' })).toBeInTheDocument()
	})
	it('reorders item IDs through the accessible controls and removes only playlist membership', async () => {
		const { store } = await renderPlaylist()
		const user = userEvent.setup()
		const label = `${i18n.t('gallery.playlist.itemOptions')}: Second game`
		await user.click(screen.getByRole('button', { name: label }))
		await user.click(within(screen.getByRole('dialog', { name: label })).getByRole('button', { name: 'Move up' }))
		await waitFor(() => expect(store.getState().playlists.currentPlaylist?.items[0].id).toBe(102))
		expect(writes).toContainEqual({ method: 'POST', path: '/api/playlists/7/items/reorder', body: { orderedIds: [102, 101] } })
		await user.click(screen.getByRole('button', { name: label }))
		await user.click(within(screen.getByRole('dialog', { name: label })).getByRole('button', { name: i18n.t('playlists.removeGame') }))
		await waitFor(() => expect(writes.at(-1)?.path).toBe('/api/playlists/7/items/102'))
		expect(writes.some((write) => write.path.startsWith('/api/games/'))).toBe(false)
	})
	it('restores the previous canonical order after a failed reorder', async () => {
		server.use(
			http.post(`${API}/playlists/:id/items/reorder`, async ({ request }) => {
				await record(request)
				return HttpResponse.json({ message: 'Fixture reorder failure' }, { status: 409 })
			})
		)
		const { store } = await renderPlaylist()
		const user = userEvent.setup()
		const label = `${i18n.t('gallery.playlist.itemOptions')}: Second game`
		await user.click(screen.getByRole('button', { name: label }))
		await user.click(within(screen.getByRole('dialog', { name: label })).getByRole('button', { name: 'Move up' }))
		await waitFor(() => expect(store.getState().playlists.error).not.toBeNull())
		expect(store.getState().playlists.currentPlaylist?.items.map((item) => item.id)).toEqual([101, 102])
		expect(screen.getByRole('alert')).toBeInTheDocument()
	})
	it('keeps membership and exposes the error instead of rejecting an unhandled remove promise', async () => {
		server.use(
			http.delete(`${API}/playlists/:id/items/:itemId`, async ({ request }) => {
				await record(request)
				return HttpResponse.json({ message: 'Fixture remove failed' }, { status: 409 })
			})
		)
		const { store } = await renderPlaylist()
		const user = userEvent.setup()
		const label = `${i18n.t('gallery.playlist.itemOptions')}: First game`
		await user.click(screen.getByRole('button', { name: label }))
		await user.click(within(screen.getByRole('dialog', { name: label })).getByRole('button', { name: i18n.t('playlists.removeGame') }))
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('gallery.common.saveError'))
		expect(store.getState().playlists.currentPlaylist?.items).toHaveLength(2)
	})
	it('keeps a failed playlist deletion review open and prevents same-tick duplicate requests', async () => {
		let release!: () => void
		const pending = new Promise<void>((resolve) => {
			release = resolve
		})
		server.use(
			http.delete(`${API}/playlists/7`, async ({ request }) => {
				await record(request)
				await pending
				return HttpResponse.json({ message: 'Fixture delete failed' }, { status: 409 })
			})
		)
		const { store } = await renderPlaylist()
		const user = userEvent.setup()
		const menu = await openMenu()
		await user.click(menu.getByRole('button', { name: 'Delete' }))
		const confirm = within(screen.getByRole('alertdialog'))
		const button = confirm.getByRole('button', { name: 'Delete' })
		fireEvent.click(button)
		fireEvent.click(button)
		await waitFor(() => expect(writes.filter((write) => write.method === 'DELETE')).toHaveLength(1))
		await act(async () => {
			release()
			await pending
		})
		await waitFor(() => expect(store.getState().playlists.error).not.toBeNull())
		expect(screen.getByRole('alertdialog')).toBeInTheDocument()
		expect(confirm.getByRole('alert')).toHaveTextContent(i18n.t('gallery.common.saveError'))
		expect(store.getState().playlists.currentPlaylist?.id).toBe(7)
	})
	it('edits a playlist through the shared form but Cancel performs no write', async () => {
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: i18n.t('gallery.playlist.edit') }))
		let sheet = within(screen.getByRole('dialog', { name: i18n.t('gallery.rules.editorTitle') }))
		await user.type(sheet.getByLabelText(i18n.t('playlists.name')), ' changed')
		await user.click(sheet.getByRole('button', { name: 'Cancel' }))
		expect(writes).toEqual([])
		await user.click(screen.getByRole('button', { name: i18n.t('gallery.playlist.edit') }))
		sheet = within(screen.getByRole('dialog', { name: i18n.t('gallery.rules.editorTitle') }))
		await user.clear(sheet.getByLabelText(i18n.t('playlists.name')))
		await user.type(sheet.getByLabelText(i18n.t('playlists.name')), 'Edited playlist')
		await user.click(sheet.getByRole('button', { name: i18n.t('gallery.rules.savePlaylist') }))
		await screen.findByRole('heading', { name: 'Edited playlist' })
		expect(writes[0]).toMatchObject({ method: 'PUT', path: '/api/playlists/7', body: { name: 'Edited playlist', isAutomatic: false } })
	})
	it('does not create a duplicate playlist when its subsequent folder move fails', async () => {
		let attempts = 0
		server.use(
			http.post(`${API}/playlists/:id/move`, async ({ request }) => {
				const body = await record(request)
				if (++attempts === 1) return HttpResponse.json({ message: 'Fixture move failed' }, { status: 409 })
				data = { ...data, groupId: body.groupId }
				return new HttpResponse(null, { status: 204 })
			})
		)
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(screen.getByRole('button', { name: i18n.t('playlists.new') }))
		const sheet = within(screen.getByRole('dialog', { name: i18n.t('gallery.rules.newTitle') }))
		await user.click(sheet.getByRole('button', { name: i18n.t('gallery.templates.playlistCustom') }))
		await user.type(sheet.getByLabelText(i18n.t('playlists.name')), 'Created playlist')
		await user.selectOptions(sheet.getByLabelText(i18n.t('gallery.rules.folder')), '1')
		await user.click(sheet.getByRole('button', { name: i18n.t('gallery.rules.savePlaylist') }))
		expect(await sheet.findByRole('alert')).toBeInTheDocument()
		await user.click(sheet.getByRole('button', { name: i18n.t('gallery.rules.savePlaylist') }))
		await waitFor(() => expect(screen.queryByRole('dialog', { name: i18n.t('gallery.rules.newTitle') })).not.toBeInTheDocument())
		expect(writes.filter((write) => write.method === 'POST' && write.path === '/api/playlists')).toHaveLength(1)
		expect(writes.some((write) => write.method === 'PUT' && write.path === '/api/playlists/19')).toBe(true)
	})
	it('duplicates a playlist only after the user picks a name and retries a name conflict', async () => {
		server.use(
			http.post(`${API}/playlists/7/duplicate`, async ({ request }) => {
				const body = await record(request)
				if (body.name === 'Personal playlist (copy)') return new HttpResponse(null, { status: 409 })
				data = fixture({ id: 21, name: body.name })
				return HttpResponse.json(data, { status: 201 })
			})
		)
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click((await openMenu()).getByRole('button', { name: 'Duplicate playlist' }))
		const dialog = within(screen.getByRole('dialog', { name: 'Duplicate playlist' }))
		const name = dialog.getByLabelText(i18n.t('playlists.name'))
		expect(name).toHaveValue('Personal playlist (copy)')
		expect(writes).toHaveLength(0)
		await user.click(dialog.getByRole('button', { name: 'Duplicate playlist' }))
		expect(await dialog.findByRole('alert')).toHaveTextContent('You already have a playlist with that name.')
		await user.clear(name)
		await user.type(name, 'Weekend replay')
		await user.click(dialog.getByRole('button', { name: 'Duplicate playlist' }))
		expect(await screen.findByRole('heading', { name: 'Weekend replay' })).toBeInTheDocument()
		expect(writes.map((write) => write.body)).toEqual([{ name: 'Personal playlist (copy)' }, { name: 'Weekend replay' }])
	})
	it('validates a pasted playlist import before issuing any request and imports only explicit valid JSON', async () => {
		await renderPlaylist()
		const user = userEvent.setup()
		await user.click(await openImport())
		const dialog = within(screen.getByRole('dialog', { name: i18n.t('playlists.import') }))
		fireEvent.change(dialog.getByRole('textbox'), { target: { value: '{"version":1}' } })
		await user.click(dialog.getByRole('button', { name: i18n.t('playlists.import') }))
		expect(writes).toEqual([])
		const transfer = { format: 'games-database-playlist', version: 1, name: 'Imported fixture', games: [{ gameId: 51 }] }
		fireEvent.change(dialog.getByRole('textbox'), { target: { value: JSON.stringify(transfer) } })
		await user.click(dialog.getByRole('button', { name: i18n.t('playlists.import') }))
		await waitFor(() => expect(writes).toContainEqual({ method: 'POST', path: '/api/playlists/import', body: transfer }))
		await waitFor(() => expect(screen.queryByRole('dialog', { name: i18n.t('playlists.import') })).not.toBeInTheDocument())
	})
	it('says in the import dialog that the playlist name is taken', async () => {
		await renderPlaylist()
		server.use(http.post(`${API}/playlists/import`, () => HttpResponse.json('Ya existe', { status: 409 })))
		const user = userEvent.setup()
		await user.click(await openImport())
		const dialog = within(screen.getByRole('dialog', { name: i18n.t('playlists.import') }))
		fireEvent.change(dialog.getByRole('textbox'), { target: { value: JSON.stringify({ format: 'games-database-playlist', version: 1, name: 'Taken', games: [] }) } })
		await user.click(dialog.getByRole('button', { name: i18n.t('playlists.import') }))
		expect(await dialog.findByText(i18n.t('playlists.nameTaken'))).toBeInTheDocument()
	})
	it('closes the option menu with Escape and keeps a failed detail read visibly retryable', async () => {
		const view = await renderPlaylist()
		await openMenu()
		await userEvent.keyboard('{Escape}')
		expect(screen.queryByRole('dialog', { name: i18n.t('gallery.playlist.actions') })).not.toBeInTheDocument()
		expect(screen.getByRole('button', { name: i18n.t('gallery.playlist.actions') })).toHaveFocus()
		view.unmount()
		server.use(http.get(`${API}/playlists/7`, () => HttpResponse.json({ message: 'Fixture unavailable' }, { status: 404 })))
		renderWithProviders(
			<Routes>
				<Route path='/playlists/:id?' element={<Playlists />} />
			</Routes>,
			{ preloadedState: { auth }, route: '/playlists/7' }
		)
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('gallery.common.loadError'))
		expect(screen.getByRole('button', { name: i18n.t('gallery.common.retry') })).toBeInTheDocument()
		expect(writes).toEqual([])
	})
})
