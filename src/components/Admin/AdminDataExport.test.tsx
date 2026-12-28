import { render as renderElement, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import userEvent from '@testing-library/user-event'

vi.mock('@/services/DataExportService', () => ({
	exportFullDatabase: vi.fn().mockResolvedValue(new Blob(['csv-data'])),
	downloadBlob: vi.fn(),
	importFullDatabase: vi.fn(),
	previewImport: vi.fn(),
	listSafetyCopies: vi.fn().mockResolvedValue([]),
	downloadSafetyCopy: vi.fn(),
	previewSafetyCopyRestore: vi.fn(),
	restoreSafetyCopy: vi.fn(),
	getExportOmissions: vi.fn().mockResolvedValue([]),
	startNetworkBackup: vi.fn(),
	getCurrentNetworkBackup: vi.fn().mockResolvedValue({ job: null }),
	cancelNetworkBackup: vi.fn(),
	analyzeFolders: vi.fn().mockResolvedValue({
		totalGamesInDatabase: 5,
		totalFoldersInFilesystem: 5,
		missingGameFolders: [],
		databaseDuplicates: { totalGamesInDatabase: 5, duplicateGroups: [] },
		folderReviews: [],
	}),
	takeFolderImages: vi.fn().mockResolvedValue({ folderName: 'Hades_old' }),
	deleteOrphanFolder: vi.fn().mockResolvedValue({ folderName: 'Old Game' }),
	deleteDuplicateGame: vi.fn().mockResolvedValue({ gameId: 1, deleted: true, message: 'Deleted' }),
	dismissDuplicateGames: vi.fn().mockResolvedValue({ dismissed: 1, message: 'Dismissed' }),
	updateImageUrls: vi.fn().mockResolvedValue({ updated: 3 }),
	clearImageCache: vi.fn().mockResolvedValue({ message: 'Cache cleared' }),
}))

vi.mock('@/hooks/useGames', () => ({
	useGames: () => ({
		refreshGames: vi.fn(),
		filters: {},
	}),
}))

vi.mock('./AdminDataExport.scss', () => ({}))

// Static import so the first test does not pay the ESM transform cost against testTimeout.
import { artworkImageUrl } from '@/utils/artworkImage'
import { AdminDataExport } from './AdminDataExport'

const render = (element: ReactElement) => renderElement(<MemoryRouter>{element}</MemoryRouter>)

describe('AdminDataExport', () => {
	beforeEach(() => vi.clearAllMocks())

	it('renders main heading', () => {
		render(<AdminDataExport />)
		expect(screen.getByText('Importar y exportar')).toBeInTheDocument()
	})

	it('renders export section', () => {
		render(<AdminDataExport />)
		expect(screen.getByText('Guardar una copia')).toBeInTheDocument()
		expect(screen.getByText('Descargar CSV')).toBeInTheDocument()
	})

	it('renders import section', () => {
		render(<AdminDataExport />)
		expect(screen.getByText('Recuperar una copia')).toBeInTheDocument()
	})

	it('looks for repeated games and spare folders with one button', async () => {
		const { analyzeFolders } = await import('@/services/DataExportService')
		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByRole('button', { name: 'Revisar' }))
		expect(analyzeFolders).toHaveBeenCalledOnce()
		expect(await screen.findByText('Ninguno, en 5 juegos revisados.')).toBeInTheDocument()
		expect(screen.getByText('Ninguna sobra, en 5 carpetas revisadas.')).toBeInTheDocument()
	})

	it('keeps the explanations folded next to what they explain', () => {
		render(<AdminDataExport />)
		expect(screen.getByText('Qué incluye').closest('details')).not.toHaveAttribute('open')
		expect(screen.getByText('Cómo funciona').closest('details')).not.toHaveAttribute('open')
	})

	it('exports CSV when clicking export button', async () => {
		const { exportFullDatabase, downloadBlob } = await import('@/services/DataExportService')
		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByText('Descargar CSV'))
		expect(exportFullDatabase).toHaveBeenCalled()
		await vi.waitFor(() => expect(downloadBlob).toHaveBeenCalled())
	})

	it('shows network sync section on localhost', () => {
		const originalLocation = globalThis.location
		Object.defineProperty(globalThis, 'location', {
			value: { ...originalLocation, hostname: 'localhost' },
			writable: true,
		})
		render(<AdminDataExport />)
		expect(screen.getByText('Copia en la red')).toBeInTheDocument()
		Object.defineProperty(globalThis, 'location', { value: originalLocation, writable: true })
	})

	const backupJob = (changes: object) => ({
		id: 'job-1',
		fullExport: true,
		state: 'running' as const,
		cancelRequested: false,
		createdAt: '2026-12-24T10:00:00Z',
		finishedAt: null,
		totalGames: 4,
		processedGames: 1,
		error: null,
		result: null,
		...changes,
	})

	it('starts a network backup, shows its progress and cancels it', async () => {
		const service = await import('@/services/DataExportService')
		vi.mocked(service.startNetworkBackup).mockResolvedValue({ job: backupJob({}) })
		vi.mocked(service.cancelNetworkBackup).mockResolvedValue({ job: backupJob({ state: 'cancelled', finishedAt: '2026-12-24T10:01:00Z' }) })
		const user = userEvent.setup()
		render(<AdminDataExport />)
		const full = screen.getByRole('button', { name: 'Copiar todo otra vez' })
		await vi.waitFor(() => expect(full).toBeEnabled())

		await user.click(full)
		expect(await screen.findByText('Copiando: 1 de 4 juegos.')).toBeInTheDocument()
		expect(screen.getAllByRole('button', { name: /^(Copiar|Copiando)/ }).every((button) => button.hasAttribute('disabled'))).toBe(true)
		expect(screen.getByRole('button', { name: 'Descargar CSV' })).toBeEnabled()

		await user.click(screen.getByRole('button', { name: 'Cancelar copia' }))
		expect(service.cancelNetworkBackup).toHaveBeenCalledWith('job-1')
		expect(await screen.findByText(/^Cancelada el/)).toBeInTheDocument()
	})

	it('shows a backup that the server restart interrupted, without starting another', async () => {
		const service = await import('@/services/DataExportService')
		vi.mocked(service.getCurrentNetworkBackup).mockResolvedValueOnce({ job: backupJob({ state: 'interrupted', finishedAt: '2026-12-24T10:01:00Z' }) })
		render(<AdminDataExport />)
		expect(await screen.findByText(/El servidor se reinició/)).toBeInTheDocument()
		expect(service.startNetworkBackup).not.toHaveBeenCalled()
	})

	it('says which images failed, why, and links to what they belong to', async () => {
		const service = await import('@/services/DataExportService')
		const stats = {
			elapsedSeconds: 1,
			totalGames: 2,
			gamesSynced: 2,
			gamesSkipped: 0,
			imagesSynced: 4,
			imagesFailed: 2,
			imagesRetried: 0,
			filesWritten: 6,
			totalPlaylists: 1,
			playlistsSynced: 1,
			playlistImagesSynced: 0,
		}
		vi.mocked(service.getCurrentNetworkBackup).mockResolvedValueOnce({
			job: backupJob({
				state: 'completed',
				finishedAt: '2026-12-24T10:01:00Z',
				result: {
					stats,
					failedImages: [
						{ gameName: 'Hades', imageTypes: ['cover'], kind: 'game', id: 7, reason: 'missing' },
						{ gameName: 'Pendientes', imageTypes: ['hero'], kind: 'playlist', id: 3, reason: 'download' },
					],
				},
			}),
		})
		render(<AdminDataExport />)
		await userEvent.setup().click(await screen.findByText('Ver qué imágenes han fallado'))
		expect(screen.getByRole('link', { name: 'Hades' })).toHaveAttribute('href', '/games/7')
		expect(screen.getByRole('link', { name: 'Pendientes' })).toHaveAttribute('href', '/playlists/3')
		expect(screen.getByText(/ya no está en el servidor/)).toBeInTheDocument()
	})

	it('lists why a file was rejected and says nothing was imported', async () => {
		const service = await import('@/services/DataExportService')
		vi.mocked(service.previewImport).mockRejectedValueOnce(Object.assign(new Error('Request failed'), { status: 400, details: ['The copy is cut.'] }))
		const user = userEvent.setup()
		const { container } = render(<AdminDataExport />)
		await user.upload(container.querySelector<HTMLInputElement>('#csv-full-import')!, new File(['x'], 'copy.csv', { type: 'text/csv' }))
		expect(await screen.findByText(/No se ha importado nada/)).toHaveTextContent('The copy is cut.')
	})

	const makeDuplicateGroupResult = () => ({
		totalGamesInDatabase: 2,
		duplicateGroups: [
			{
				normalizedKey: '1|2',
				matchType: 'exact',
				confidence: 100,
				reason: 'Coincidencia exacta: mismo título normalizado o el mismo Steam App ID.',
				games: [
					{
						id: 1,
						name: 'God of War',
						platformName: 'PC',
						folderName: 'God_of_War',
						folderPath: '/share/1/Games/God_of_War',
						folderExists: true,
						filesystemChecked: true,
						isExported: true,
						lastExportedAt: '2026-01-01T00:00:00Z',
						logoDownloaded: true,
						coverDownloaded: true,
						hero: 'https://cdn2.steamgriddb.com/hero/aaaaaaaaaaaaaaaa.png',
						createdAt: '2025-01-01',
						updatedAt: '2025-02-01',
					},
					{
						id: 2,
						name: 'GOD OF WAR',
						platformName: 'PC',
						folderName: 'GOD_OF_WAR',
						folderExists: false,
						filesystemChecked: true,
						isExported: false,
					},
				],
			},
		],
	})

	const review = (changes: object) => ({
		totalGamesInDatabase: 2,
		totalFoldersInFilesystem: 3,
		missingGameFolders: [],
		databaseDuplicates: { totalGamesInDatabase: 2, duplicateGroups: [] },
		folderReviews: [],
		...changes,
	})
	const picture = (url: string, same = false) => ({ type: 'cover' as const, url, same })
	const folder = (folderName: string, changes: object = {}) => ({
		folderName,
		repeated: false,
		canUse: true,
		images: [picture(`/game-images/1/Games/${folderName}/cover.png?v=1`)],
		sizeBytes: 10_485_760,
		fileCount: 2,
		modifiedAt: '2025-02-01T00:00:00Z',
		savedName: null,
		...changes,
	})
	const folderReviews = () => [
		{
			entityType: 'Game' as const,
			name: 'Hades',
			ownerId: 7,
			current: [picture('/game-images/1/Games/Hades/cover.png?v=2', true)],
			folders: [folder('Hades_old', { savedName: 'Hades (viejo)' }), folder('Hades__gdb_7', { repeated: true })],
		},
		{ entityType: 'Playlist' as const, name: 'Antigua', current: [], folders: [folder('Antigua')] },
		{ entityType: 'Playlist' as const, name: 'Vacía', current: [], folders: [folder('Vacia', { repeated: true, images: [] })] },
	]
	const openReview = async (result: object) => {
		const service = await import('@/services/DataExportService')
		vi.mocked(service.analyzeFolders).mockResolvedValueOnce(review(result))
		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByRole('button', { name: 'Revisar' }))
		return { service, user }
	}
	const confirm = async (user: ReturnType<typeof userEvent.setup>, name = 'Confirmar') => user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))

	const refused = (code: string) => Object.assign(new Error('Server wording'), { code })

	it('puts the pictures of now next to the ones of the old folder', async () => {
		await openReview({ folderReviews: folderReviews() })
		const old = within(await screen.findByRole('article', { name: 'Hades_old' }))
		expect(old.getByText('Antes se llamaba «Hades (viejo)» y quedan imágenes de entonces.')).toBeInTheDocument()
		expect(old.getByText('Ahora')).toBeInTheDocument()
		expect(old.getByText('En la carpeta antigua')).toBeInTheDocument()
		expect(old.getAllByRole('img', { name: 'Carátula' })).toHaveLength(2)
		expect(old.getByRole('link', { name: 'Hades' })).toHaveAttribute('href', '/games/7')
		const gone = within(screen.getByRole('article', { name: 'Antigua' }))
		expect(gone.getByText(/Esta playlist ya no existe/)).toBeInTheDocument()
		expect(gone.queryByRole('button', { name: 'Usar las antiguas' })).not.toBeInTheDocument()
	})

	it('does not offer the old pictures while the current ones have no copy', async () => {
		await openReview({ folderReviews: [{ ...folderReviews()[0], folders: [folder('Hades_old', { canUse: false })] }] })
		const old = within(await screen.findByRole('article', { name: 'Hades_old' }))
		expect(old.getByText(/haz antes una copia al servidor/)).toBeInTheDocument()
		expect(old.queryByRole('button', { name: 'Usar las antiguas' })).not.toBeInTheDocument()
	})

	it('gives a game its old pictures and says so in the same place', async () => {
		const { service, user } = await openReview({ folderReviews: folderReviews() })
		vi.mocked(service.analyzeFolders).mockResolvedValueOnce(review({ folderReviews: folderReviews() }))
		await user.click(within(await screen.findByRole('article', { name: 'Hades_old' })).getByRole('button', { name: 'Usar las antiguas' }))
		expect(service.takeFolderImages).toHaveBeenCalledWith('Hades_old', 'Game')
		expect(await within(screen.getByRole('article', { name: 'Hades_old' })).findByText(/^Cambiadas/)).toBeInTheDocument()
	})

	it('deletes together only the folders that repeat what is in use', async () => {
		const { service, user } = await openReview({ folderReviews: folderReviews() })
		await user.click(await screen.findByRole('button', { name: 'Borrar las 2 repetidas' }))
		await confirm(user)
		expect(await screen.findByText('2 carpetas borradas.')).toBeInTheDocument()
		expect(vi.mocked(service.deleteOrphanFolder).mock.calls).toEqual([
			['Hades__gdb_7', 'Game'],
			['Vacia', 'Playlist'],
		])
		expect(screen.getByRole('article', { name: 'Hades_old' })).toBeInTheDocument()
	})

	it('says next to the folder that a copy is running when it cannot be deleted', async () => {
		const { service, user } = await openReview({ folderReviews: folderReviews() })
		vi.mocked(service.deleteOrphanFolder).mockRejectedValueOnce(refused('syncAlreadyRunning'))
		const old = within(await screen.findByRole('article', { name: 'Hades_old' }))
		await user.click(old.getByRole('button', { name: 'Quedarme con las de ahora' }))
		await confirm(user)
		expect(await old.findByText(/Hay una copia al servidor en marcha/)).toBeInTheDocument()
		vi.mocked(service.deleteOrphanFolder).mockRejectedValueOnce(new Error('HTTP 500'))
		await user.click(old.getByRole('button', { name: 'Quedarme con las de ahora' }))
		await confirm(user)
		expect(await old.findByText('No se ha podido borrar: Hades_old.')).toBeInTheDocument()
	})

	it('shows only what differs between repeated games and marks the one with more of your data', async () => {
		const result = makeDuplicateGroupResult()
		Object.assign(result.duplicateGroups[0].games[0], { grade: 90, finished: '2025-03-01' })
		await openReview({ databaseDuplicates: result })
		const kept = within(await screen.findByRole('article', { name: 'God of War #1' }))
		expect(kept.getByText('Tiene más datos tuyos')).toBeInTheDocument()
		expect(kept.getByText('90')).toBeInTheDocument()
		expect(kept.queryByText('Plataforma')).not.toBeInTheDocument()
		expect(within(screen.getByRole('article', { name: 'GOD OF WAR #2' })).queryByText('Tiene más datos tuyos')).not.toBeInTheDocument()
		expect(screen.getByText('Datos iguales en todos').closest('details')).toHaveTextContent('PlataformaPC')
		expect(document.querySelector('.de-folder__images img')).toHaveAttribute('src', artworkImageUrl('https://cdn2.steamgriddb.com/hero/aaaaaaaaaaaaaaaa.png'))
	})

	it('deletes a repeated game only after confirmation', async () => {
		const { service, user } = await openReview({ databaseDuplicates: makeDuplicateGroupResult() })
		const remove = (await screen.findAllByRole('button', { name: 'Borrar este' }))[0]
		await user.click(remove)
		await confirm(user, 'Cancelar')
		expect(service.deleteDuplicateGame).not.toHaveBeenCalled()
		await user.click(remove)
		await confirm(user)
		expect(service.deleteDuplicateGame).toHaveBeenCalledWith(1)
	})

	it('reviews only the games when the server has no image storage', async () => {
		await openReview({ storageAvailable: false })
		expect(await screen.findByText('Ninguno, en 2 juegos revisados.')).toBeInTheDocument()
		expect(screen.queryByText('Carpetas de imágenes')).not.toBeInTheDocument()
	})

	it('changes the picture address to this site or to another one', async () => {
		const service = await import('@/services/DataExportService')
		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByRole('button', { name: 'Cambiar dirección' }))
		const sheet = within(await screen.findByRole('dialog', { name: 'Dirección de las imágenes' }))
		expect(sheet.getByRole('radio', { name: /Esta web/ })).toBeChecked()
		await user.click(sheet.getByRole('radio', { name: 'Otra dirección' }))
		await user.type(sheet.getByRole('textbox', { name: 'Otra dirección' }), 'https://fotos.fixture.test')
		await user.click(sheet.getByRole('button', { name: 'Cambiar dirección' }))
		await vi.waitFor(() => expect(service.updateImageUrls).toHaveBeenCalledWith('https://fotos.fixture.test'))
	})

	it('lists the first hundred games without a copy and counts the rest', async () => {
		await openReview({ missingGameFolders: Array.from({ length: 103 }, (_, index) => ({ gameId: index + 1, gameName: `Game ${index + 1}` })) })
		expect(await screen.findByText('103 juegos sin copia de sus imágenes')).toBeInTheDocument()
		expect(screen.getByText('Y 3 más.')).toBeInTheDocument()
		expect(screen.getByText('Game 100')).toBeInTheDocument()
		expect(screen.queryByText('Game 101')).not.toBeInTheDocument()
	})
})
