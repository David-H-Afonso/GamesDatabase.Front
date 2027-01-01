import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import type { SteamWishlistAnalysisJob, SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { SteamWishlistPanel } from './SteamWishlistPanel'

const service = vi.hoisted(() => ({
	getWishlist: vi.fn(),
	getWishlistPrices: vi.fn(),
	getCurrentWishlistAnalysisJob: vi.fn(),
	getWishlistObservations: vi.fn(),
	startWishlistAnalysis: vi.fn(),
	cancelWishlistAnalysis: vi.fn(),
	importWishlist: vi.fn(),
	importWishlistFromSteam: vi.fn(),
	overrideWishlistSource: vi.fn(),
	findWishlistArtwork: vi.fn(),
	setWishlistOwned: vi.fn(),
	setWishlistDecision: vi.fn(),
	pairWishlistBrowser: vi.fn(),
	startDealForgeSession: vi.fn(),
	addStoreGame: vi.fn(),
}))
vi.mock('@/services/SteamService/SteamService', () => ({ steamService: service }))
vi.mock('@/services/GameStatusService/GameStatusService', () => ({
	getActiveGameStatuses: vi.fn(async () => [
		{ id: 4, name: 'Jugando' },
		{ id: 9, name: 'Pendiente' },
	]),
}))

// Recent, because an old Steam price is not recommended.
const CHECKED = new Date(Date.now() - 86_400_000).toISOString()
const item = (appId: number, name: string, position: number, extra: Partial<SteamWishlistItem> = {}): SteamWishlistItem => ({
	appId,
	name,
	position,
	firstImportedAt: CHECKED,
	lastSeenAt: CHECKED,
	...extra,
})
const price = (appId: number, finalMinor: number, discountPercent = 0): SteamWishlistPrice => ({
	appId,
	provider: 'steam',
	country: 'ES',
	status: 'ok',
	finalMinor,
	currency: 'EUR',
	discountPercent,
	sourceUrl: `https://store.steampowered.com/app/${appId}/`,
	checkedAt: CHECKED,
})
const ITEMS = [item(10, 'Amber Signal', 0), item(20, 'Harbor Tides', 1, { gdbGameId: 7 }), item(30, 'Orbit Garden', 2)]
const archivelink = `archivelink:?xt=urn:archiveid:${'a'.repeat(40)}&dn=amber`
const OBSERVATIONS = [
	{
		appId: 10,
		name: 'Amber Signal',
		sources: {
			akp: { status: 'ok', finalMinor: 250, currency: 'EUR', merchant: 'Keyhouse', region: 'EU', sourceUrl: 'https://www.allkeyshop.com/blog/amber', checkedAt: CHECKED },
			archivedcatalog: {
				status: 'ok',
				variant: 'without',
				catalogSource: 'archivedcatalogDaily',
				sourceUrl: 'https://archived-source.invalid/amber/',
				checkedAt: CHECKED,
				archiveDetails: { size: '12 GB', archivelinks: [archivelink, 'archivelink:?xt=urn:archiveid:broken'] },
			},
		},
	},
]
const job = (state: SteamWishlistAnalysisJob['state'], extra: Partial<SteamWishlistAnalysisJob> = {}): SteamWishlistAnalysisJob => ({
	id: 'job-1',
	country: 'ES',
	state,
	cancelRequested: false,
	total: 3,
	processed: 1,
	succeeded: 1,
	unknown: 0,
	failed: 0,
	createdAt: CHECKED,
	updatedAt: CHECKED,
	items: [],
	...extra,
})

beforeEach(() => {
	vi.clearAllMocks()
	sessionStorage.clear()
	service.findWishlistArtwork.mockResolvedValue({})
	service.getWishlist.mockResolvedValue(ITEMS)
	service.getWishlistPrices.mockResolvedValue([price(10, 1599, 20), price(20, 399, 90)])
	service.getCurrentWishlistAnalysisJob.mockResolvedValue(null)
	service.getWishlistObservations.mockResolvedValue(OBSERVATIONS)
	service.startWishlistAnalysis.mockResolvedValue(job('queued'))
})

/* How a user drives the screen. Only these helpers depend on its layout. */
type User = ReturnType<typeof userEvent.setup>
const ui = {
	async open() {
		const user = userEvent.setup()
		const view = render(
			<MemoryRouter>
				<SteamWishlistPanel />
			</MemoryRouter>
		)
		await waitFor(() => expect(screen.queryByText('Cargando wishlist guardada…')).not.toBeInTheDocument())
		return { user, ...view }
	},
	names: () => Array.from(document.querySelectorAll('.wl-name'), (node) => node.textContent),
	row: (name: string) => screen.getByText(name, { selector: '.wl-name' }).closest('tr')!,
	async menu(user: User, button: string, entry: string) {
		await user.click(screen.getByRole('button', { name: button }))
		await user.click(screen.getByRole(/^menuitem/.test(entry) ? entry : 'menuitem', { name: entry }))
	},
	async list(user: User, entry: string) {
		await ui.menu(user, 'Más opciones de la lista', entry)
	},
	async detail(user: User, name: string) {
		await user.click(screen.getByText(name, { selector: '.wl-name' }))
		return screen.getByRole('dialog', { name })
	},
	async analyzeOne(user: User, name: string) {
		await ui.menu(user, `Más opciones de ${name}`, 'Analizar juego')
	},
	async select(user: User, name: string) {
		const toggle = screen.getByRole('button', { name: 'Seleccionar juegos' })
		if (toggle.getAttribute('aria-pressed') === 'false') await user.click(toggle)
		await user.click(screen.getByRole('checkbox', { name: `Seleccionar ${name}` }))
	},
	search: () => screen.getByRole('searchbox', { name: 'Buscar juego por nombre o AppID' }),
	sort: () => screen.getByRole('combobox', { name: 'Ordenar por' }),
	async filter(user: User, source: string, value: string) {
		const toggle = screen.getByRole('button', { name: /^Filtros/ })
		if (toggle.getAttribute('aria-expanded') === 'false') await user.click(toggle)
		await user.selectOptions(screen.getByRole('combobox', { name: source }), value)
	},
	async exportAs(user: User, format: 'JSON' | 'CSV') {
		await ui.list(user, 'Exportar la lista')
		await user.click(screen.getByRole('menuitem', { name: `Exportar ${format}` }))
	},
	async importSheet(user: User) {
		await ui.list(user, 'Actualizar la lista')
	},
	async choose(user: User, content: unknown) {
		const file = new File([typeof content === 'string' ? content : JSON.stringify(content)], 'wishlist.json', { type: 'application/json' })
		if (!screen.queryByLabelText('Elegir archivo JSON')) await ui.importSheet(user)
		await user.upload(screen.getByLabelText('Elegir archivo JSON'), file)
	},
}

describe('SteamWishlistPanel: list', () => {
	it('loads the list, prices, job and observations of the chosen market', async () => {
		const { user } = await ui.open()
		// The best deal comes first.
		expect(ui.names()).toEqual(['Harbor Tides', 'Amber Signal', 'Orbit Garden'])
		expect(service.getWishlistPrices).toHaveBeenLastCalledWith('ES')
		await user.selectOptions(screen.getByRole('combobox', { name: 'Región de precios' }), 'US')
		await waitFor(() => expect(service.getWishlistObservations).toHaveBeenLastCalledWith('US'))
		expect(service.getWishlistPrices).toHaveBeenLastCalledWith('US')
	})

	it('says so when the list cannot be loaded', async () => {
		service.getWishlist.mockRejectedValue(new Error('offline'))
		await ui.open()
		expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar la lista de deseados guardada.')
	})

	it('invites to import when the list is empty', async () => {
		service.getWishlist.mockResolvedValue([])
		await ui.open()
		expect(screen.getByText('Tu lista de deseados está vacía')).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Analizar lista' })).not.toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Importar desde Steam' })).toHaveClass('gdb-button--primary')
	})

	it('searches by name or AppID, filters by state and says when nothing matches', async () => {
		const { user } = await ui.open()
		await user.type(ui.search(), 'harb')
		expect(ui.names()).toEqual(['Harbor Tides'])
		await user.clear(ui.search())
		await user.type(ui.search(), '30')
		expect(ui.names()).toEqual(['Orbit Garden'])
		await user.clear(ui.search())
		await ui.filter(user, 'Steam', 'unchecked')
		expect(ui.names()).toEqual(['Orbit Garden'])
		await user.type(ui.search(), 'zzz')
		expect(screen.getByText('No hay juegos que coincidan')).toBeInTheDocument()
		await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
		expect(ui.names()).toHaveLength(3)
		await ui.filter(user, 'ArchivedCatalog', 'without')
		expect(ui.names()).toEqual(['Amber Signal'])
	})

	it('sorts by the chosen column and reverses it', async () => {
		const { user } = await ui.open()
		await user.selectOptions(ui.sort(), 'price')
		expect(ui.names()).toEqual(['Harbor Tides', 'Amber Signal', 'Orbit Garden'])
		await user.click(screen.getByRole('button', { name: 'Invertir orden: Menor primero' }))
		expect(ui.names()).toEqual(['Amber Signal', 'Harbor Tides', 'Orbit Garden'])
		await user.selectOptions(ui.sort(), 'name')
		expect(ui.names()).toEqual(['Amber Signal', 'Harbor Tides', 'Orbit Garden'])
	})

	it('sorts from the column headings, first the way each one is usually read', async () => {
		const { user } = await ui.open()
		const heading = (name: string) => screen.getByRole('columnheader', { name })
		await user.click(within(heading('Steam')).getByRole('button'))
		expect(heading('Steam')).toHaveAttribute('aria-sort', 'ascending')
		expect(ui.names()).toEqual(['Harbor Tides', 'Amber Signal', 'Orbit Garden'])
		await user.click(within(heading('Steam')).getByRole('button'))
		expect(heading('Steam')).toHaveAttribute('aria-sort', 'descending')
		expect(ui.names()).toEqual(['Amber Signal', 'Harbor Tides', 'Orbit Garden'])
		await user.click(within(heading('Dto.')).getByRole('button'))
		expect(heading('Dto.')).toHaveAttribute('aria-sort', 'descending')
		expect(heading('Steam')).not.toHaveAttribute('aria-sort')
		expect(ui.names()).toEqual(['Harbor Tides', 'Amber Signal', 'Orbit Garden'])
	})

	it('paginates and keeps the selection across pages', async () => {
		service.getWishlist.mockResolvedValue(Array.from({ length: 60 }, (_, index) => item(100 + index, `Game ${index + 1}`, index)))
		service.getWishlistPrices.mockResolvedValue([])
		const { user } = await ui.open()
		await user.selectOptions(screen.getByRole('combobox', { name: 'Juegos por página' }), '25')
		expect(ui.names()).toHaveLength(25)
		expect(screen.getByText('1–25 de 60 juegos')).toBeInTheDocument()
		await ui.select(user, 'Game 1')
		await user.click(screen.getByRole('button', { name: 'Siguiente' }))
		expect(ui.names()[0]).toBe('Game 26')
		await user.click(screen.getByRole('checkbox', { name: 'Seleccionar juegos de esta página' }))
		await user.selectOptions(screen.getByRole('combobox', { name: 'Ir a la página' }), '2')
		expect(ui.names()).toHaveLength(10)
		await user.click(screen.getByRole('button', { name: 'Analizar selección (26)' }))
		expect(service.startWishlistAnalysis).toHaveBeenCalledWith('ES', true, [100, ...Array.from({ length: 25 }, (_, index) => 125 + index)])
	})

	it('clears the selection', async () => {
		const { user } = await ui.open()
		expect(screen.queryByRole('button', { name: 'Limpiar selección' })).not.toBeInTheDocument()
		expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
		await ui.select(user, 'Orbit Garden')
		await user.click(screen.getByRole('button', { name: 'Limpiar selección' }))
		expect(screen.getByRole('checkbox', { name: 'Seleccionar Orbit Garden' })).not.toBeChecked()
	})
})

describe('SteamWishlistPanel: analysis', () => {
	it('analyzes the whole list or one game and wakes DealForge', async () => {
		const wake = vi.spyOn(window, 'postMessage')
		const { user } = await ui.open()
		await user.click(screen.getByRole('button', { name: 'Analizar lista' }))
		expect(service.startWishlistAnalysis).toHaveBeenLastCalledWith('ES', true, undefined)
		await waitFor(() => expect(wake).toHaveBeenCalledWith('dealforge:analysis-started', window.location.origin))
		wake.mockRestore()
	})

	it('analyzes one game without external sources when asked', async () => {
		const wake = vi.spyOn(window, 'postMessage')
		const { user } = await ui.open()
		await user.click(screen.getByRole('button', { name: 'Más opciones de la lista' }))
		await user.click(screen.getByRole('menuitemcheckbox', { name: 'Incluir AllKeyShop y ArchivedCatalog' }))
		await ui.analyzeOne(user, 'Harbor Tides')
		expect(service.startWishlistAnalysis).toHaveBeenLastCalledWith('ES', false, 20)
		expect(wake).not.toHaveBeenCalledWith('dealforge:analysis-started', window.location.origin)
		wake.mockRestore()
	})

	it('reports that an analysis could not start', async () => {
		service.startWishlistAnalysis.mockRejectedValue(new Error('busy'))
		const { user } = await ui.open()
		await user.click(screen.getByRole('button', { name: 'Analizar lista' }))
		expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo iniciar el análisis de la lista de deseados.')
	})

	it('shows the progress of an active analysis and cancels it', async () => {
		const active = job('running', { currentAppId: 20 })
		service.getCurrentWishlistAnalysisJob.mockResolvedValue(active)
		service.cancelWishlistAnalysis.mockResolvedValue({ ...active, state: 'cancelling', cancelRequested: true })
		const { user } = await ui.open()
		expect(screen.getByText('Análisis en curso')).toBeInTheDocument()
		expect(screen.getByRole('progressbar')).toHaveAttribute('value', '1')
		expect(screen.getByRole('button', { name: 'Analizar lista' })).toBeDisabled()
		expect(screen.getByRole('combobox', { name: 'Región de precios' })).toBeDisabled()
		expect(screen.getByText('33 %')).toBeInTheDocument()
		const line = document.querySelector<HTMLElement>('.wl-progress')!
		expect(within(line).getByText('Harbor Tides')).toBeInTheDocument()
		// Its own line: the title and the buttons do not move while it works.
		expect(line.closest('.wl-head')).toBeNull()
		await user.click(screen.getByRole('button', { name: 'Cancelar análisis' }))
		expect(service.cancelWishlistAnalysis).toHaveBeenCalledWith('job-1')
		expect(await screen.findByRole('button', { name: 'Cancelando…' })).toBeDisabled()
	})

	it('ends an analysis that only waits for DealForge, so another one can start', async () => {
		const waiting = job('waitingBrowser', { processed: 3 })
		service.getCurrentWishlistAnalysisJob.mockResolvedValue(waiting)
		service.cancelWishlistAnalysis.mockResolvedValue({ ...waiting, state: 'completedPartial', cancelRequested: true })
		const { user } = await ui.open()
		expect(screen.getByRole('button', { name: 'Analizar lista' })).toBeDisabled()
		await user.click(screen.getByRole('button', { name: 'Terminar sin DealForge' }))
		await waitFor(() => expect(screen.getByRole('button', { name: 'Analizar lista' })).toBeEnabled())
	})

	it('polls until the analysis ends and then reloads the observations', async () => {
		service.getCurrentWishlistAnalysisJob.mockResolvedValueOnce(job('running')).mockResolvedValue(job('completed', { processed: 3 }))
		await ui.open()
		await waitFor(() => expect(screen.getByText(/^analizado el/)).toBeInTheDocument(), { timeout: 4000 })
		await waitFor(() => expect(service.getWishlistObservations).toHaveBeenCalledTimes(2))
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('keeps a manual decision and the previous offer when a later job fails to check', async () => {
		service.getWishlistObservations.mockResolvedValue([
			{
				appId: 10,
				name: 'Amber Signal',
				sources: {
					akp: OBSERVATIONS[0].sources.akp,
					archivedcatalog: { status: 'ok', correctionSource: 'manual', reason: 'manualFound', sourceUrl: 'https://archived-source.invalid/manual/', checkedAt: CHECKED },
				},
			},
		])
		service.getCurrentWishlistAnalysisJob.mockResolvedValue(
			job('completedPartial', {
				items: [
					{
						appId: 10,
						name: 'Amber Signal',
						status: 'ok',
						attempts: 1,
						sources: { akp: { status: 'unavailable', checkedAt: new Date().toISOString() }, archivedcatalog: { status: 'ok', variant: 'with' } },
					},
				],
			})
		)
		const { user } = await ui.open()
		const detail = await ui.detail(user, 'Amber Signal')
		const archivedcatalog = within(detail).getByRole('region', { name: 'ArchivedCatalog' })
		expect(within(archivedcatalog).getByText('Encontrado manualmente', { selector: 'span' })).toBeInTheDocument()
		expect(within(archivedcatalog).getByRole('link', { name: 'Ver en ArchivedCatalog' })).toHaveAttribute('href', 'https://archived-source.invalid/manual/')
		expect(within(detail).getByRole('link', { name: /Observación anterior/ })).toHaveAttribute('href', 'https://www.allkeyshop.com/blog/amber')
	})
})

describe('SteamWishlistPanel: sources', () => {
	it('links verified pages, searches the provider otherwise and offers only valid archivelinks', async () => {
		const { user } = await ui.open()
		expect(within(ui.row('Amber Signal')).getByText(/15,99/)).toBeInTheDocument()
		let detail = await ui.detail(user, 'Amber Signal')
		expect(within(detail).getByRole('link', { name: 'Ver en AllKeyShop' })).toHaveAttribute('href', 'https://www.allkeyshop.com/blog/amber')
		expect(within(detail).getByRole('link', { name: 'Descargar (archivelink)' })).toHaveAttribute('href', archivelink)
		expect(within(detail).getByRole('link', { name: 'Ver en Steam' })).toHaveAttribute('href', 'https://store.steampowered.com/app/10/')
		await user.click(within(detail).getByRole('button', { name: 'Cerrar' }))
		detail = await ui.detail(user, 'Orbit Garden')
		expect(within(detail).getByRole('link', { name: 'Buscar en AllKeyShop' })).toHaveAttribute('href', 'https://www.allkeyshop.com/blog/products/?search_name=Orbit%20Garden')
		expect(within(detail).getByRole('link', { name: 'Buscar en ArchivedCatalog' })).toHaveAttribute('href', 'https://archived-source.invalid/?s=Orbit%20Garden')
	})

	it('offers the same pages from the menu of each game', async () => {
		const { user } = await ui.open()
		await user.click(screen.getByRole('button', { name: 'Más opciones de Amber Signal' }))
		expect(screen.getAllByRole('menuitem')).toHaveLength(6)
		await user.click(screen.getByRole('menuitem', { name: 'Ver en tiendas y descargas' }))
		const hrefs = screen.getAllByRole('menuitem').map((entry) => entry.getAttribute('href'))
		expect(hrefs).toEqual([null, 'https://store.steampowered.com/app/10/', 'https://www.allkeyshop.com/blog/amber', 'https://archived-source.invalid/amber/', archivelink])
		expect(screen.getAllByRole('menuitem')[1]).toHaveFocus()
		// Escape leaves the group first, back on the entry that opened it.
		await user.keyboard('{Escape}')
		expect(screen.getByRole('menuitem', { name: 'Ver en tiendas y descargas' })).toHaveFocus()
		await user.keyboard('{Home}{ArrowDown}')
		expect(screen.getByRole('menuitem', { name: 'Ver detalle' })).toHaveFocus()
		await user.keyboard('{Escape}')
		expect(screen.queryByRole('menu')).not.toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Más opciones de Amber Signal' })).toHaveFocus()
	})

	it('saves a manual review and reloads', async () => {
		service.overrideWishlistSource.mockResolvedValue(undefined)
		const { user } = await ui.open()
		const archivedcatalog = within(await ui.detail(user, 'Orbit Garden')).getByRole('region', { name: 'ArchivedCatalog' })
		await user.click(within(archivedcatalog).getByText('Revisión manual'))
		await user.selectOptions(within(archivedcatalog).getByRole('combobox'), 'found')
		await user.type(within(archivedcatalog).getByRole('textbox'), 'https://archived-source.invalid/orbit/')
		await user.click(within(archivedcatalog).getByRole('button', { name: 'Guardar revisión' }))
		expect(service.overrideWishlistSource).toHaveBeenCalledWith(30, 'ES', 'archivedcatalog', 'found', 'https://archived-source.invalid/orbit/')
		await waitFor(() => expect(service.getWishlist).toHaveBeenCalledTimes(2))
	})

	it('adds a game to GDB with the pending status preselected', async () => {
		service.addStoreGame.mockResolvedValue({ gdbGameId: 55 })
		const { user } = await ui.open()
		await user.click(screen.getByRole('button', { name: 'Añadir Orbit Garden a GDB' }))
		const sheet = await screen.findByRole('dialog', { name: 'Añadir a GDB' })
		expect(within(sheet).getByRole('combobox', { name: 'Estado en la colección' })).toHaveValue('9')
		await user.click(within(sheet).getByRole('button', { name: 'Añadir a GDB' }))
		expect(service.addStoreGame).toHaveBeenCalledWith(30, { wishlistStatusId: 9 })
		expect(await screen.findByRole('button', { name: 'Abrir Orbit Garden en GDB' })).toBeVisible()
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Añadir Harbor Tides a GDB' })).not.toBeInTheDocument()
	})
})

describe('SteamWishlistPanel: import and export', () => {
	const summary = { total: 1, added: 1, updated: 0, removed: 0 }

	it('merges or replaces only after confirming', async () => {
		service.importWishlist.mockResolvedValue(summary)
		const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
		const { user } = await ui.open()
		await ui.choose(user, { steamId: '76561190000000000', complete: true, items: [{ appId: 99, title: ' New ' }] })
		expect(await screen.findByText('1 juegos listos para importar.')).toBeInTheDocument()
		await user.click(screen.getByRole('button', { name: 'Reemplazar lista completa' }))
		expect(service.importWishlist).not.toHaveBeenCalled()
		await user.click(screen.getByRole('button', { name: 'Reemplazar lista completa' }))
		expect(service.importWishlist).toHaveBeenCalledWith([{ appId: 99, name: 'New', position: 0 }], true, '76561190000000000', undefined)
		expect(await screen.findByText('Lista actualizada: 1 juego añadido.')).toBeInTheDocument()
		confirm.mockRestore()
	})

	it('cannot replace with a partial read, and restores analysis from its own export', async () => {
		service.importWishlist.mockResolvedValue(summary)
		const { user } = await ui.open()
		const steam = { status: 'ok' }
		await ui.choose(user, { version: 1, exportedAt: CHECKED, country: 'US', items: [{ appId: 99, name: 'New', position: 4, steam }] })
		expect(await screen.findByText(/Se recupera el análisis guardado para US/)).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Reemplazar lista completa' })).toBeDisabled()
		await user.click(screen.getByRole('button', { name: 'Combinar importación' }))
		expect(service.importWishlist).toHaveBeenCalledWith([expect.objectContaining({ appId: 99, position: 4, steam })], false, undefined, 'US')
	})

	it.each([
		['text', 'not json'],
		[
			'duplicates',
			[
				{ appId: 1, name: 'a' },
				{ appId: 1, name: 'b' },
			],
		],
		['missing name', [{ appId: 1 }]],
		['bad account', { steamId: '1', complete: true, items: [] }],
	])('rejects an invalid file (%s)', async (_, content) => {
		const { user } = await ui.open()
		await ui.choose(user, content)
		expect(await screen.findByRole('alert')).toHaveTextContent('El archivo no es una exportación JSON válida de la lista de deseados.')
		expect(screen.queryByRole('button', { name: 'Combinar importación' })).not.toBeInTheDocument()
	})

	it.each([
		[undefined, 'Steam no ha dado la lista completa. Se conserva la que tenías.'],
		['steamWishlistBlocked', /Steam no deja leer esta lista/],
		['steamWishlistUnknown', /Steam no confirmó si la lista está vacía/],
	])('explains a failed Steam import (%s)', async (code, message) => {
		service.importWishlistFromSteam.mockRejectedValue(Object.assign(new Error('failed'), code ? { code } : {}))
		const { user } = await ui.open()
		await ui.importSheet(user)
		await user.click(screen.getByRole('button', { name: 'Importar desde Steam' }))
		expect(await screen.findByRole('alert')).toHaveTextContent(message)
	})

	it('summarizes a Steam import', async () => {
		service.importWishlistFromSteam.mockResolvedValue({ ...summary, readStatus: 'partial', pagesRead: 2 })
		const { user } = await ui.open()
		await ui.importSheet(user)
		await user.click(screen.getByRole('button', { name: 'Importar desde Steam' }))
		expect(await screen.findByText(/Lectura parcial/)).toHaveTextContent(/^Lista actualizada: 1 juego añadido\. Lectura parcial/)
	})

	it('exports every game, in the current order and ignoring filters, as JSON and CSV', async () => {
		const files: Blob[] = []
		const create = vi.fn((blob: Blob) => (files.push(blob), 'blob:wishlist'))
		Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() })
		const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
		const { user } = await ui.open()
		await user.selectOptions(ui.sort(), 'price')
		await user.type(ui.search(), 'Amber')
		await ui.exportAs(user, 'JSON')
		await ui.exportAs(user, 'CSV')
		const json = JSON.parse(await files[0].text())
		expect(json).toMatchObject({ version: 1, country: 'ES' })
		expect(json.items.map((row: { appId: number }) => row.appId)).toEqual([20, 10, 30])
		expect(Object.keys(json.items[1])).toEqual(['appId', 'name', 'position', 'steam', 'akp', 'archivedcatalog', 'action', 'score'])
		expect(json.items[1]).toEqual({
			appId: 10,
			name: 'Amber Signal',
			position: 0,
			steam: price(10, 1599, 20),
			akp: OBSERVATIONS[0].sources.akp,
			archivedcatalog: OBSERVATIONS[0].sources.archivedcatalog,
			action: 'available',
			score: 55,
		})
		const bytes = new Uint8Array(await files[1].arrayBuffer())
		expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
		const csv = (await files[1].text()).split('\r\n')
		expect(csv[0].replace(/^\uFEFF/, '')).toBe(
			'appId,name,position,country,steamStatus,steamPriceMinor,steamCurrency,steamDiscountPercent,steamCheckedAt,akpStatus,akpReason,akpPriceMinor,akpCurrency,akpMerchant,akpEdition,akpRegion,akpUrl,akpCheckedAt,archivedcatalogStatus,archivedcatalogReason,archivedcatalogVariant,archivedcatalogUrl,archivedcatalogCheckedAt,action,score,ggdealsKeyMinor,ggdealsCurrency,ggdealsUrl,ggdealsCheckedAt'
		)
		expect(csv).toHaveLength(4)
		expect(csv[2]).toContain('"10","Amber Signal","0","ES","ok","1599","EUR","20"')
		expect(click).toHaveBeenCalledTimes(2)
		click.mockRestore()
	})
})

describe('SteamWishlistPanel: decisions', () => {
	it('marks a game by hand with the prices it was chosen at, and undoes it', async () => {
		service.setWishlistDecision.mockImplementation(async (_: number, decision: object | null) => ({ decision: decision && { ...decision, decidedAt: CHECKED } }))
		const { user } = await ui.open()
		await ui.menu(user, 'Más opciones de Amber Signal', 'Marcar como…')
		const sheet = screen.getByRole('dialog', { name: 'Marcar como…' })
		expect(within(sheet).getByRole('button', { name: /^Automático/ })).toHaveTextContent('ArchivedCatalog disponible')
		await user.click(within(sheet).getByRole('button', { name: 'Superoferta' }))
		expect(service.setWishlistDecision).toHaveBeenCalledWith(10, { action: 'superDeal', country: 'ES', steamMinor: 1599, keyMinor: 250, currency: 'EUR', archive: 'available' })
		expect(ui.row('Amber Signal')).toHaveTextContent('SuperofertaMarcado por ti')
		expect(ui.names()[0]).toBe('Amber Signal')
		await ui.menu(user, 'Más opciones de Amber Signal', 'Marcar como…')
		await user.click(screen.getByRole('button', { name: /^Automático/ }))
		expect(service.setWishlistDecision).toHaveBeenLastCalledWith(10, null)
		expect(ui.row('Amber Signal')).toHaveTextContent('ArchivedCatalog disponible')
	})

	it('forgets a choice once the price drops, so it does not come back later', async () => {
		service.setWishlistDecision.mockResolvedValue({ decision: null })
		const decision = { action: 'wait', country: 'ES', steamMinor: 1700, currency: 'EUR', archive: 'available' as const, decidedAt: CHECKED }
		service.getWishlist.mockResolvedValue([
			{ ...ITEMS[0], decision },
			{ ...ITEMS[1], decision: { ...decision, steamMinor: 399, archive: 'unknown' } },
		])
		await ui.open()
		await waitFor(() => expect(service.setWishlistDecision).toHaveBeenCalledWith(10, null))
		expect(service.setWishlistDecision).toHaveBeenCalledTimes(1)
		expect(ui.row('Harbor Tides')).toHaveTextContent('Esperar rebaja')
	})

	it('takes an owned game off the list, with a way back', async () => {
		service.setWishlistOwned.mockImplementation(async (_: number, owned: boolean) => ({ ownedAt: owned ? CHECKED : null }))
		const { user } = await ui.open()
		await ui.menu(user, 'Más opciones de Amber Signal', 'Ya lo tengo')
		expect(ui.names()).not.toContain('Amber Signal')
		await user.click(screen.getByRole('button', { name: 'Deshacer' }))
		expect(ui.names()).toContain('Amber Signal')
		await ui.menu(user, 'Más opciones de Amber Signal', 'Ya lo tengo')
		await user.click(screen.getByRole('button', { name: 'Más opciones de la lista' }))
		await user.click(screen.getByRole('menuitemcheckbox', { name: 'Ver los que ya tengo (1)' }))
		expect(ui.names()).toEqual(['Amber Signal'])
	})

	it('keeps the search and the order when coming back to the list', async () => {
		const { user, unmount } = await ui.open()
		await user.selectOptions(ui.sort(), 'price')
		await user.type(ui.search(), 'Orbit')
		unmount()
		await ui.open()
		expect(ui.search()).toHaveValue('Orbit')
		expect(ui.sort()).toHaveValue('price')
	})

	it('asks once for missing art and says when nobody sells a key', async () => {
		service.findWishlistArtwork.mockResolvedValue({ 30: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/30/abc/header.jpg' })
		service.getWishlistObservations.mockResolvedValue([
			{
				appId: 30,
				name: 'Orbit Garden',
				sources: { akp: { status: 'unavailable', reason: 'unreachable', checkedAt: CHECKED } },
				keyPrices: { storeMinor: 399, currency: 'EUR', checkedAt: CHECKED },
			},
		])
		await ui.open()
		await waitFor(() => expect(ui.row('Orbit Garden').querySelector('img')).toHaveAttribute('src', expect.stringContaining('/30/abc/header.jpg')))
		expect(service.findWishlistArtwork).toHaveBeenCalledTimes(1)
		expect(ui.row('Orbit Garden')).toHaveTextContent('Sin claves a la venta')
	})

	it('shows cards instead of a table on a phone', async () => {
		const original = window.matchMedia
		window.matchMedia = ((query: string) => ({ matches: query.includes('800px'), addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never
		try {
			const { user } = await ui.open()
			expect(screen.queryByRole('table')).not.toBeInTheDocument()
			await user.click(screen.getByRole('button', { name: 'Más opciones de Harbor Tides' }))
			const menu = screen.getByRole('dialog', { name: 'Harbor Tides' })
			expect(within(menu).getByRole('button', { name: 'Abrir en GDB' })).toBeVisible()
			await user.click(within(menu).getByRole('button', { name: 'Ver detalle' }))
			expect(screen.getByRole('dialog', { name: 'Harbor Tides' })).toHaveTextContent('Puesto 2 en Steam')
		} finally {
			window.matchMedia = original
		}
	})
})

describe('SteamWishlistPanel: DealForge', () => {
	it('creates and copies a connection code', async () => {
		service.pairWishlistBrowser.mockResolvedValue('code-123')
		const { user } = await ui.open()
		await ui.list(user, 'Conectar DealForge')
		await user.click(screen.getByRole('button', { name: 'Obtener código de conexión de DealForge' }))
		expect(await screen.findByDisplayValue('code-123')).toHaveAttribute('readonly')
		await user.click(screen.getByRole('button', { name: 'Copiar código de conexión' }))
		expect(await screen.findByText('Código de conexión copiado.')).toBeInTheDocument()
		await expect(navigator.clipboard.readText()).resolves.toBe('code-123')
	})

	it('answers a valid session challenge from the same window only', async () => {
		service.startDealForgeSession.mockResolvedValue({ code: 'session' })
		const post = vi.spyOn(window, 'postMessage')
		await ui.open()
		expect(post).toHaveBeenCalledWith('dealforge:gdb-ready', window.location.origin)
		const challenge = 'A'.repeat(43)
		const send = (source: Window | null, value: string) =>
			act(async () => {
				fireEvent(window, new MessageEvent('message', { data: { type: 'dealforge:session-challenge', challenge: value }, origin: window.location.origin, source }))
			})
		await send(null, challenge)
		await send(window, 'short')
		expect(service.startDealForgeSession).not.toHaveBeenCalled()
		await send(window, challenge)
		expect(service.startDealForgeSession).toHaveBeenCalledWith(challenge)
		expect(post).toHaveBeenCalledWith({ type: 'dealforge:session-response', challenge, code: 'session' }, window.location.origin)
		post.mockRestore()
	})
})
