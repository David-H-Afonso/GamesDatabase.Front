import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import type { SteamWishlistAnalysisJob, SteamWishlistItem, SteamWishlistPrice, SteamWishlistSource } from '@/services/SteamService/SteamService'
import { SteamWishlistPanel } from './SteamWishlistPanel'

const service = vi.hoisted(() => ({
	getWishlist: vi.fn(),
	getWishlistPrices: vi.fn(),
	getCurrentWishlistAnalysisJob: vi.fn(),
	getWishlistObservations: vi.fn(),
	getWishlistSources: vi.fn(),
	getWishlistLinkSchemes: vi.fn(),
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
const bulkUpdateGames = vi.hoisted(() => vi.fn())
vi.mock('@/services/GamesService/GamesService', () => ({ getGameById: vi.fn(), bulkUpdateGames }))
vi.mock('@/components/Home/components/BulkEditModal', () => ({
	default: ({ selectedCount, onSave, onClose }: { selectedCount: number; onSave: (updates: object) => Promise<void>; onClose: () => void }) => (
		<button type='button' onClick={() => void onSave({ platformId: 3 }).then(onClose)}>{`Guardar ${selectedCount}`}</button>
	),
}))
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
const MODULE: SteamWishlistSource = {
	id: 'other-libraries',
	name: 'Otras bibliotecas',
	skipsDlc: false,
	badges: [
		{ id: 'owned', labelEs: 'Disponible', labelEn: 'Available', tone: 'good' },
		{ id: 'review', labelEs: 'Revisar', labelEn: 'Check', tone: 'caution' },
		{ id: 'blocked', labelEs: 'Bloqueado', labelEn: 'Blocked', tone: 'bad' },
	],
}
const SECOND: SteamWishlistSource = {
	id: 'second-store',
	name: 'Segunda tienda',
	skipsDlc: false,
	badges: [{ id: 'buy', labelEs: 'Comprar', labelEn: 'Buy', tone: 'caution' }],
}
const THIRD: SteamWishlistSource = {
	id: 'third-app',
	name: 'Tercera app',
	skipsDlc: true,
	badges: [{ id: 'have', labelEs: 'Tengo', labelEn: 'Have', tone: 'bad' }],
}
const LINKS = [
	{ id: 'download', labelEs: 'Descargar', labelEn: 'Download', href: 'https://example.test/amber-download' },
	{ id: 'open', labelEs: 'Abrir en app', labelEn: 'Open in app', href: 'opaque://open/amber' },
	{ id: 'bad-script', labelEs: 'Malo', labelEn: 'Bad', href: 'javascript:alert(1)' },
	{ id: 'bad-http', labelEs: 'Malo dos', labelEn: 'Bad two', href: 'http://example.test/amber' },
]
const MODULE_OBSERVATION = {
	status: 'ok' as const,
	badgeId: 'owned',
	size: '12 GB',
	coverUrl: 'https://example.test/amber-cover.jpg',
	tags: ['Adventure', 'Open world'],
	sourceUrl: 'https://example.test/other-libraries/amber/',
	alreadyAvailable: true,
	links: LINKS,
	checkedAt: CHECKED,
}
const OBSERVATIONS = [
	{
		appId: 10,
		name: 'Amber Signal',
		sources: {
			akp: { status: 'ok', finalMinor: 250, currency: 'EUR', merchant: 'Keyhouse', region: 'EU', sourceUrl: 'https://www.allkeyshop.com/blog/amber', checkedAt: CHECKED },
			'other-libraries': MODULE_OBSERVATION,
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
	service.getWishlistSources.mockResolvedValue([MODULE])
	service.getWishlistLinkSchemes.mockResolvedValue(['https', 'opaque'])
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
		await waitFor(() => expect(service.getWishlistSources).toHaveBeenCalled())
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
	it('loads the list, prices, job, sources and observations of the chosen market', async () => {
		const { user } = await ui.open()
		// The best deal comes first.
		expect(ui.names()).toEqual(['Harbor Tides', 'Amber Signal', 'Orbit Garden'])
		expect(service.getWishlistPrices).toHaveBeenLastCalledWith('ES')
		expect(ui.row('Amber Signal')).toHaveTextContent('Ya disponible en Otras bibliotecas')
		expect(within(ui.row('Amber Signal')).getByText('Disponible')).toBeInTheDocument()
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
		await ui.filter(user, 'Otras bibliotecas', 'owned')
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

	it('filters and sorts by each module state and size', async () => {
		service.getWishlistObservations.mockResolvedValue([
			...OBSERVATIONS,
			{
				appId: 30,
				name: 'Orbit Garden',
				sources: { 'other-libraries': { status: 'unknown', reason: 'noExactMatch', checkedAt: CHECKED } },
			},
		])
		const { user } = await ui.open()
		await user.selectOptions(ui.sort(), 'source:other-libraries')
		expect(ui.names()).toEqual(['Orbit Garden', 'Amber Signal', 'Harbor Tides'])
		await user.selectOptions(ui.sort(), 'size:other-libraries')
		expect(ui.names()).toEqual(['Amber Signal', 'Harbor Tides', 'Orbit Garden'])
		expect(screen.getByRole('option', { name: 'Otras bibliotecas — Estado' })).toHaveValue('source:other-libraries')
		expect(screen.getByRole('option', { name: 'Otras bibliotecas — Tamaño de la fuente' })).toHaveValue('size:other-libraries')
		await ui.filter(user, 'Otras bibliotecas', 'noExactMatch')
		expect(ui.names()).toEqual(['Orbit Garden'])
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

describe('SteamWishlistPanel: modules', () => {
	it('works without modules and leaves no empty column, filter or sort option', async () => {
		service.getWishlistSources.mockResolvedValue([])
		service.getWishlistObservations.mockResolvedValue([{ ...OBSERVATIONS[0], sources: { akp: OBSERVATIONS[0].sources.akp } }])
		const { user } = await ui.open()
		expect(ui.names()).toEqual(['Harbor Tides', 'Amber Signal', 'Orbit Garden'])
		expect(screen.queryByRole('columnheader', { name: 'Otras bibliotecas' })).not.toBeInTheDocument()
		expect(screen.queryByRole('option', { name: /Otras bibliotecas/ })).not.toBeInTheDocument()
		await user.click(screen.getByRole('button', { name: /^Filtros/ }))
		expect(screen.queryByRole('combobox', { name: 'Otras bibliotecas' })).not.toBeInTheDocument()
		const detail = await ui.detail(user, 'Amber Signal')
		expect(within(detail).queryByRole('region', { name: 'Otras bibliotecas' })).not.toBeInTheDocument()
		expect(within(detail).getByRole('region', { name: 'AllKeyShop' })).toBeInTheDocument()
	})

	it('works when the sources endpoint is missing, as on an older API', async () => {
		service.getWishlistSources.mockRejectedValue(new Error('404'))
		await ui.open()
		expect(ui.names()).toHaveLength(3)
		expect(screen.queryByRole('columnheader', { name: 'Otras bibliotecas' })).not.toBeInTheDocument()
		expect(service.getWishlistSources).toHaveBeenCalledTimes(1)
	})

	it('draws three modules in columns, filters, orders and the detail', async () => {
		service.getWishlistSources.mockResolvedValue([MODULE, SECOND, THIRD])
		service.getWishlistObservations.mockResolvedValue([
			{
				appId: 10,
				name: 'Amber Signal',
				sources: {
					akp: OBSERVATIONS[0].sources.akp,
					'other-libraries': MODULE_OBSERVATION,
					'second-store': { status: 'unknown', reason: 'noExactMatch', checkedAt: CHECKED },
					'third-app': { status: 'ok', badgeId: 'have', size: '5 GB', sourceUrl: 'https://example.test/third/amber', checkedAt: CHECKED },
				},
			},
		])
		const { user } = await ui.open()
		expect(screen.getByRole('columnheader', { name: 'Otras bibliotecas' })).toBeInTheDocument()
		expect(screen.getByRole('columnheader', { name: 'Segunda tienda' })).toBeInTheDocument()
		expect(screen.getByRole('columnheader', { name: 'Tercera app' })).toBeInTheDocument()
		const row = ui.row('Amber Signal')
		expect(within(row).getByText('Disponible')).toBeInTheDocument()
		expect(within(row).getByText('Tengo')).toBeInTheDocument()
		expect(within(row).getByText('5 GB')).toBeInTheDocument()
		expect(screen.getByRole('option', { name: 'Segunda tienda — Estado' })).toHaveValue('source:second-store')
		expect(screen.getByRole('option', { name: 'Segunda tienda — Tamaño de la fuente' })).toHaveValue('size:second-store')
		expect(screen.getByRole('option', { name: 'Tercera app — Estado' })).toHaveValue('source:third-app')
		expect(screen.getByRole('option', { name: 'Tercera app — Tamaño de la fuente' })).toHaveValue('size:third-app')
		const detail = await ui.detail(user, 'Amber Signal')
		expect(within(detail).getByRole('region', { name: 'Otras bibliotecas' })).toBeInTheDocument()
		expect(within(detail).getByRole('region', { name: 'Segunda tienda' })).toBeInTheDocument()
		expect(within(detail).getByRole('region', { name: 'Tercera app' })).toBeInTheDocument()
	})

	it('shows three module cards on a phone without a table', async () => {
		const original = window.matchMedia
		window.matchMedia = ((query: string) => ({ matches: query.includes('800px'), addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never
		service.getWishlistSources.mockResolvedValue([MODULE, SECOND, THIRD])
		try {
			await ui.open()
			expect(screen.queryByRole('table')).not.toBeInTheDocument()
			const labels = Array.from(document.querySelectorAll('.wl-card__prices dt'), (node) => node.textContent)
			expect(labels).toEqual(expect.arrayContaining(['Otras bibliotecas', 'Segunda tienda', 'Tercera app']))
		} finally {
			window.matchMedia = original
		}
	})

	it('uses the labels and links in the language of the page', async () => {
		try {
			await act(async () => {
				await i18n.changeLanguage('en')
			})
			const { user } = await ui.open()
			expect(await screen.findByText('Already available on Otras bibliotecas')).toBeInTheDocument()
			const detail = await ui.detail(user, 'Amber Signal')
			const region = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
			expect(within(region).getByText('Available', { selector: 'span' })).toBeInTheDocument()
			expect(within(region).getByRole('link', { name: 'Download' })).toHaveAttribute('href', 'https://example.test/amber-download')
			expect(within(region).getByRole('link', { name: 'Open in app' })).toHaveAttribute('href', 'opaque://open/amber')
			expect(within(region).getByText('Opens an app (opaque)')).toBeInTheDocument()
			await user.click(within(detail).getByRole('button', { name: 'Close' }))
			await user.click(screen.getByRole('button', { name: /^Filters/ }))
			expect(screen.getByRole('option', { name: 'Available' })).toBeInTheDocument()
		} finally {
			await act(async () => {
				await i18n.changeLanguage('es')
			})
		}
	})

	it('shows only https links when the API does not allow other schemes', async () => {
		service.getWishlistLinkSchemes.mockResolvedValue(['https'])
		const { user } = await ui.open()
		const detail = await ui.detail(user, 'Amber Signal')
		const region = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
		expect(within(region).getByRole('link', { name: 'Descargar' })).toHaveAttribute('href', 'https://example.test/amber-download')
		expect(within(region).queryByRole('link', { name: 'Abrir en app' })).not.toBeInTheDocument()
		expect(within(region).queryByText(/Abre una aplicación/)).not.toBeInTheDocument()
		await user.click(within(detail).getByRole('button', { name: 'Cerrar' }))
		await user.click(screen.getByRole('button', { name: 'Más opciones de Amber Signal' }))
		await user.click(screen.getByRole('menuitem', { name: 'Ver en tiendas y descargas' }))
		const labels = screen.getAllByRole('menuitem').map((entry) => entry.textContent)
		expect(labels.some((label) => label?.includes('Descargar'))).toBe(true)
		expect(labels.some((label) => label?.includes('Abrir en app'))).toBe(false)
	})

	it('shows only https links when the link schemes endpoint is missing', async () => {
		service.getWishlistLinkSchemes.mockRejectedValue(new Error('404'))
		const { user } = await ui.open()
		const detail = await ui.detail(user, 'Amber Signal')
		const region = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
		expect(within(region).getByRole('link', { name: 'Descargar' })).toBeInTheDocument()
		expect(within(region).queryByRole('link', { name: 'Abrir en app' })).not.toBeInTheDocument()
	})

	it('skips the expansions of a module that says so', async () => {
		service.getWishlistSources.mockResolvedValue([{ ...MODULE, skipsDlc: true }])
		service.getWishlistObservations.mockResolvedValue([
			{ appId: 10, name: 'Amber Signal', isDlc: true, sources: { akp: OBSERVATIONS[0].sources.akp } },
		])
		const { user } = await ui.open()
		expect(within(ui.row('Amber Signal')).getByText('Solo juego base')).toBeInTheDocument()
		const detail = await ui.detail(user, 'Amber Signal')
		const region = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
		expect(within(region).getByText('Solo juego base')).toBeInTheDocument()
		expect(within(region).queryByText('Revisión manual')).not.toBeInTheDocument()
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
		await user.click(screen.getByRole('menuitemcheckbox', { name: 'Incluir AllKeyShop y las fuentes' }))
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
		await waitFor(() => expect(screen.getByText(/^Revisado el/)).toBeInTheDocument(), { timeout: 4000 })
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
					'other-libraries': {
						status: 'ok',
						correctionSource: 'manual',
						reason: 'manualFound',
						sourceUrl: 'https://example.test/other-libraries/manual/',
						checkedAt: CHECKED,
					},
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
						sources: { akp: { status: 'unavailable', checkedAt: new Date().toISOString() }, 'other-libraries': { status: 'ok', badgeId: 'owned', alreadyAvailable: false } },
					},
				],
			})
		)
		const { user } = await ui.open()
		const detail = await ui.detail(user, 'Amber Signal')
		const region = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
		expect(within(region).getByText('Encontrado manualmente', { selector: 'span' })).toBeInTheDocument()
		expect(within(region).getByRole('link', { name: 'Ver en Otras bibliotecas' })).toHaveAttribute('href', 'https://example.test/other-libraries/manual/')
		expect(within(detail).getByRole('link', { name: /Observación anterior/ })).toHaveAttribute('href', 'https://www.allkeyshop.com/blog/amber')
	})
})

describe('SteamWishlistPanel: sources', () => {
	it('links https pages and safe opaque links, and ignores http and script links', async () => {
		const { user } = await ui.open()
		expect(within(ui.row('Amber Signal')).getByText(/15,99/)).toBeInTheDocument()
		let detail = await ui.detail(user, 'Amber Signal')
		expect(within(detail).getByRole('link', { name: 'Ver en AllKeyShop' })).toHaveAttribute('href', 'https://www.allkeyshop.com/blog/amber')
		expect(within(detail).getByRole('link', { name: 'Ver en Steam' })).toHaveAttribute('href', 'https://store.steampowered.com/app/10/')
		const region = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
		expect(within(region).getByText('Disponible', { selector: 'span' })).toHaveAttribute('data-tone', 'good')
		expect(region.querySelector('img')).toHaveAttribute('src', 'https://example.test/amber-cover.jpg')
		expect(within(region).getByRole('link', { name: 'Ver en Otras bibliotecas' })).toHaveAttribute('href', 'https://example.test/other-libraries/amber/')
		const download = within(region).getByRole('link', { name: 'Descargar' })
		expect(download).toHaveAttribute('href', 'https://example.test/amber-download')
		expect(download).toHaveAttribute('target', '_blank')
		expect(download).toHaveAttribute('rel', 'noreferrer')
		const open = within(region).getByRole('link', { name: 'Abrir en app' })
		expect(open).toHaveAttribute('href', 'opaque://open/amber')
		expect(open).not.toHaveAttribute('target')
		expect(within(region).getByText('Abre una aplicación (opaque)')).toBeInTheDocument()
		expect(within(region).queryByRole('link', { name: 'Malo' })).not.toBeInTheDocument()
		expect(within(region).queryByRole('link', { name: 'Malo dos' })).not.toBeInTheDocument()
		await user.click(within(detail).getByRole('button', { name: 'Cerrar' }))
		detail = await ui.detail(user, 'Orbit Garden')
		expect(within(detail).getByRole('link', { name: 'Buscar en AllKeyShop' })).toHaveAttribute('href', 'https://www.allkeyshop.com/blog/products/?search_name=Orbit%20Garden')
		const other = within(detail).getByRole('region', { name: 'Otras bibliotecas' })
		expect(within(other).queryByRole('link')).not.toBeInTheDocument()
	})

	it('offers the same pages and module links from the menu of each game', async () => {
		const { user } = await ui.open()
		await user.click(screen.getByRole('button', { name: 'Más opciones de Amber Signal' }))
		expect(screen.getAllByRole('menuitem')).toHaveLength(6)
		await user.click(screen.getByRole('menuitem', { name: 'Ver en tiendas y descargas' }))
		const hrefs = screen.getAllByRole('menuitem').map((entry) => entry.getAttribute('href'))
		expect(hrefs).toEqual([
			null,
			'https://store.steampowered.com/app/10/',
			'https://www.allkeyshop.com/blog/amber',
			'https://example.test/other-libraries/amber/',
			'https://example.test/amber-download',
			'opaque://open/amber',
		])
		expect(screen.getByRole('menuitem', { name: 'Descargar' })).toHaveAttribute('target', '_blank')
		expect(screen.getByRole('menuitem', { name: 'Abrir en app' })).not.toHaveAttribute('target')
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
		const other = within(await ui.detail(user, 'Orbit Garden')).getByRole('region', { name: 'Otras bibliotecas' })
		await user.click(within(other).getByText('Revisión manual'))
		await user.selectOptions(within(other).getByRole('combobox'), 'found')
		await user.type(within(other).getByRole('textbox'), 'https://example.test/other-libraries/orbit/')
		await user.click(within(other).getByRole('button', { name: 'Guardar revisión' }))
		expect(service.overrideWishlistSource).toHaveBeenCalledWith(30, 'ES', 'other-libraries', 'found', 'https://example.test/other-libraries/orbit/')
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

	it('edits only the chosen games that are in GDB, or adds the rest and then edits them all', async () => {
		service.addStoreGame.mockImplementation(async (appId: number) => ({ gdbGameId: appId + 100 }))
		bulkUpdateGames.mockImplementation(async ({ gameIds }: { gameIds: number[] }) => ({ updatedCount: gameIds.length, totalRequested: gameIds.length }))
		const { user } = await ui.open()
		await ui.select(user, 'Harbor Tides')
		expect(screen.getByRole('button', { name: 'Editar (1)' })).toBeVisible()
		expect(screen.queryByRole('button', { name: /^Añadir a GDB/ })).not.toBeInTheDocument()
		await ui.select(user, 'Amber Signal')
		await ui.select(user, 'Orbit Garden')

		await user.click(screen.getByRole('button', { name: 'Editar los de GDB (1)' }))
		await user.click(await screen.findByRole('button', { name: 'Guardar 1' }))
		expect(bulkUpdateGames).toHaveBeenLastCalledWith({ gameIds: [7], platformId: 3 })
		expect(await screen.findByText('1 de 1 juegos actualizados')).toBeVisible()

		await user.click(screen.getByRole('button', { name: 'Añadir a GDB (2)' }))
		await user.click(within(await screen.findByRole('dialog', { name: 'Añadir a GDB' })).getByRole('button', { name: 'Añadir a GDB' }))
		expect(service.addStoreGame.mock.calls).toEqual([
			[10, { wishlistStatusId: 9 }],
			[30, { wishlistStatusId: 9 }],
		])
		await user.click(await screen.findByRole('button', { name: 'Editar (3)' }))
		for (const name of ['Amber Signal', 'Harbor Tides', 'Orbit Garden']) expect(screen.getByRole('checkbox', { name: `Seleccionar ${name}` })).toBeChecked()
		await user.click(await screen.findByRole('button', { name: 'Guardar 3' }))
		expect(bulkUpdateGames).toHaveBeenLastCalledWith({ gameIds: [110, 7, 130], platformId: 3 })
	})

	it('keeps the games that could not be added in the sheet and retries only those', async () => {
		service.addStoreGame.mockResolvedValueOnce({ gdbGameId: 110 }).mockRejectedValueOnce(new Error('Steam')).mockResolvedValueOnce({ gdbGameId: 130 })
		const { user } = await ui.open()
		await ui.select(user, 'Amber Signal')
		await ui.select(user, 'Orbit Garden')
		await user.click(screen.getByRole('button', { name: 'Añadir a GDB (2)' }))
		const sheet = await screen.findByRole('dialog', { name: 'Añadir a GDB' })
		await user.click(within(sheet).getByRole('button', { name: 'Añadir a GDB' }))
		expect(await within(sheet).findByRole('alert')).toHaveTextContent('No se pudo añadir Orbit Garden.')
		await user.click(within(sheet).getByRole('button', { name: 'Añadir a GDB' }))
		expect(await screen.findByRole('button', { name: 'Editar (2)' })).toBeVisible()
		expect(service.addStoreGame.mock.calls.map(([appId]) => appId)).toEqual([10, 30, 30])
	})

	it('stops a long add after the game in progress', async () => {
		let finish!: (game: { gdbGameId: number }) => void
		service.addStoreGame.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
		const { user } = await ui.open()
		await ui.select(user, 'Amber Signal')
		await ui.select(user, 'Orbit Garden')
		await user.click(screen.getByRole('button', { name: 'Añadir a GDB (2)' }))
		const sheet = await screen.findByRole('dialog', { name: 'Añadir a GDB' })
		await user.click(within(sheet).getByRole('button', { name: 'Añadir a GDB' }))
		expect(within(sheet).getByText('Añadiendo 1 de 2: Amber Signal')).toBeVisible()
		await user.click(within(sheet).getByRole('button', { name: 'Parar' }))
		await act(async () => finish({ gdbGameId: 110 }))
		expect(service.addStoreGame).toHaveBeenCalledOnce()
		expect(screen.getByRole('button', { name: 'Editar los de GDB (1)' })).toBeVisible()
		expect(screen.getByRole('button', { name: 'Añadir a GDB (1)' })).toBeVisible()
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

	it('restores module sources and ignores unknown fields of an old file', async () => {
		service.importWishlist.mockResolvedValue(summary)
		const { user } = await ui.open()
		const source = { status: 'ok', badgeId: 'owned', size: '12 GB', alreadyAvailable: true, checkedAt: CHECKED }
		await ui.choose(user, {
			version: 1,
			exportedAt: CHECKED,
			country: 'ES',
			items: [
				{
					appId: 99,
					name: 'New',
					position: 4,
					sources: { 'other-libraries': source },
					legacySource: { status: 'ok', size: '3 GB' },
					unknownField: 'ignored',
				},
			],
		})
		expect(await screen.findByText(/Se recupera el análisis guardado para ES/)).toBeInTheDocument()
		await user.click(screen.getByRole('button', { name: 'Combinar importación' }))
		expect(service.importWishlist).toHaveBeenCalledWith([expect.objectContaining({ appId: 99, position: 4, sources: { 'other-libraries': source } })], false, undefined, 'ES')
		const imported = service.importWishlist.mock.calls[0][0][0]
		expect(imported).not.toHaveProperty('legacySource')
		expect(imported).not.toHaveProperty('unknownField')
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

	it('exports every game, in the current order and ignoring filters, as JSON and CSV with module columns', async () => {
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
		expect(Object.keys(json.items[1])).toEqual(['appId', 'name', 'position', 'steam', 'akp', 'sources', 'action', 'score'])
		expect(json.items[1]).toEqual({
			appId: 10,
			name: 'Amber Signal',
			position: 0,
			steam: price(10, 1599, 20),
			akp: OBSERVATIONS[0].sources.akp,
			sources: { 'other-libraries': MODULE_OBSERVATION },
			action: 'available',
			score: 55,
		})
		const bytes = new Uint8Array(await files[1].arrayBuffer())
		expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
		const csv = (await files[1].text()).split('\r\n')
		expect(csv[0].replace(/^\uFEFF/, '')).toBe(
			'appId,name,position,country,steamStatus,steamPriceMinor,steamCurrency,steamDiscountPercent,steamCheckedAt,akpStatus,akpReason,akpPriceMinor,akpCurrency,akpMerchant,akpEdition,akpRegion,akpUrl,akpCheckedAt,other-librariesStatus,other-librariesReason,other-librariesBadge,other-librariesSize,other-librariesUrl,other-librariesCheckedAt,action,score,ggdealsKeyMinor,ggdealsCurrency,ggdealsUrl,ggdealsCheckedAt'
		)
		expect(csv).toHaveLength(4)
		expect(csv[2]).toContain('"10","Amber Signal","0","ES","ok","1599","EUR","20"')
		expect(csv[2]).toContain('"ok","","owned","12 GB","https://example.test/other-libraries/amber/"')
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
		expect(within(sheet).getByRole('button', { name: /^Automático/ })).toHaveTextContent('Ya disponible en Otras bibliotecas')
		await user.click(within(sheet).getByRole('button', { name: 'Superoferta' }))
		expect(service.setWishlistDecision).toHaveBeenCalledWith(10, { action: 'superDeal', country: 'ES', steamMinor: 1599, keyMinor: 250, currency: 'EUR', alternative: 'available' })
		expect(ui.row('Amber Signal')).toHaveTextContent('SuperofertaMarcado por ti')
		expect(ui.names()[0]).toBe('Amber Signal')
		await ui.menu(user, 'Más opciones de Amber Signal', 'Marcar como…')
		await user.click(screen.getByRole('button', { name: /^Automático/ }))
		expect(service.setWishlistDecision).toHaveBeenLastCalledWith(10, null)
		expect(ui.row('Amber Signal')).toHaveTextContent('Ya disponible en Otras bibliotecas')
	})

	it('forgets a choice once the price drops, so it does not come back later', async () => {
		service.setWishlistDecision.mockResolvedValue({ decision: null })
		const decision = { action: 'wait', country: 'ES', steamMinor: 1700, currency: 'EUR', alternative: 'available' as const, decidedAt: CHECKED }
		service.getWishlist.mockResolvedValue([
			{ ...ITEMS[0], decision },
			{ ...ITEMS[1], decision: { ...decision, steamMinor: 399, alternative: 'unknown' as const } },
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
