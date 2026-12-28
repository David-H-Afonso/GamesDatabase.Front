import { render, screen, within } from '@testing-library/react'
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
		difference: 0,
		potentialDuplicates: [],
		orphanFolders: [],
		missingGameFolders: [],
		databaseDuplicates: { totalGamesInDatabase: 5, duplicateGroups: [] },
	}),
	analyzeDatabaseDuplicates: vi.fn().mockResolvedValue({ totalGamesInDatabase: 5, duplicateGroups: [] }),
	deleteOrphanFolder: vi.fn().mockResolvedValue({ folderName: 'Old Game', deleted: true, message: 'Deleted' }),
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

	it('renders duplicates section', () => {
		render(<AdminDataExport />)
		expect(screen.getByText('Juegos repetidos')).toBeInTheDocument()
		expect(screen.getByText('Buscar repetidos')).toBeInTheDocument()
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

	it('searches for duplicates when clicking button', async () => {
		const { analyzeDatabaseDuplicates } = await import('@/services/DataExportService')
		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByText('Buscar repetidos'))
		expect(analyzeDatabaseDuplicates).toHaveBeenCalled()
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

	it('lists orphan folders with reason, size and delete action', async () => {
		const { analyzeFolders } = await import('@/services/DataExportService')
		vi.mocked(analyzeFolders).mockResolvedValueOnce({
			totalGamesInDatabase: 3,
			totalFoldersInFilesystem: 4,
			difference: 1,
			potentialDuplicates: [],
			orphanFolders: [
				{
					folderName: 'Old_Game',
					fullPath: '/share/1/Games/Old_Game',
					reason: 'La carpeta existe en el almacenamiento pero su nombre no coincide con ningún juego de la base de datos.',
					createdAt: '2025-01-01T00:00:00Z',
					modifiedAt: '2025-02-01T00:00:00Z',
					sizeBytes: 10_485_760,
					fileCount: 12,
				},
			],
			missingGameFolders: [],
			databaseDuplicates: { totalGamesInDatabase: 3, duplicateGroups: [] },
		})

		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByText('Revisar carpetas'))

		expect(await screen.findByText('Old_Game')).toBeInTheDocument()
		expect(screen.getByText(/no coincide con ningún juego/)).toBeInTheDocument()
		expect(screen.getByText(/10 MB/)).toBeInTheDocument()
		expect(screen.getByText(/12 archivo/)).toBeInTheDocument()
		expect(screen.getByText('Borrar')).toBeInTheDocument()
	})

	it('shows duplicate comparison with folder and export status', async () => {
		const { analyzeDatabaseDuplicates } = await import('@/services/DataExportService')
		vi.mocked(analyzeDatabaseDuplicates).mockResolvedValueOnce(makeDuplicateGroupResult())

		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByText('Buscar repetidos'))

		expect(await screen.findByText('God of War')).toBeInTheDocument()
		expect(screen.getByText('GOD OF WAR')).toBeInTheDocument()
		// Folder association is shown per duplicate record
		expect(screen.getByText(/God_of_War/)).toBeInTheDocument()
		// Export status labels rendered
		expect(screen.getAllByText('Exportado').length).toBeGreaterThan(0)
		expect(screen.getByText('No exportado')).toBeInTheDocument()
		// One delete button per record + dismiss action
		expect(screen.getAllByText('Borrar este')).toHaveLength(2)
		expect(screen.getByText('No están repetidos')).toBeInTheDocument()
		expect(document.querySelector('.duplicate-game-card__media img')).toHaveAttribute('src', artworkImageUrl('https://cdn2.steamgriddb.com/hero/aaaaaaaaaaaaaaaa.png'))
	})

	it('deletes a duplicate game only after confirmation', async () => {
		const { analyzeDatabaseDuplicates, deleteDuplicateGame } = await import('@/services/DataExportService')
		vi.mocked(analyzeDatabaseDuplicates).mockResolvedValueOnce(makeDuplicateGroupResult())

		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByText('Buscar repetidos'))
		await screen.findByText('God of War')

		await user.click(screen.getAllByText('Borrar este')[0])

		const dialog = await screen.findByRole('alertdialog')
		await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))

		expect(deleteDuplicateGame).toHaveBeenCalledWith(1)
	})

	it('does not delete a duplicate game when confirmation is cancelled', async () => {
		const { analyzeDatabaseDuplicates, deleteDuplicateGame } = await import('@/services/DataExportService')
		vi.mocked(analyzeDatabaseDuplicates).mockResolvedValueOnce(makeDuplicateGroupResult())

		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByText('Buscar repetidos'))
		await screen.findByText('God of War')

		await user.click(screen.getAllByText('Borrar este')[0])

		const dialog = await screen.findByRole('alertdialog')
		await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

		expect(deleteDuplicateGame).not.toHaveBeenCalled()
	})

	it('words the analysis reasons itself and keeps a failed folder deletion on screen', async () => {
		const service = await import('@/services/DataExportService')
		vi.mocked(service.analyzeFolders).mockResolvedValueOnce({
			totalGamesInDatabase: 1,
			totalFoldersInFilesystem: 2,
			difference: 1,
			potentialDuplicates: [{ gameName: 'Same', folderNames: ['Same', 'SAME'], reason: 'Server wording' }],
			orphanFolders: [{ folderName: 'Old', fullPath: '/share/Old', reason: 'Server wording' }],
			missingGameFolders: [],
		})
		vi.mocked(service.deleteOrphanFolder).mockRejectedValueOnce(new Error('HTTP 500: {"message":"Server wording"}'))
		const user = userEvent.setup()
		render(<AdminDataExport />)
		await user.click(screen.getByRole('button', { name: 'Revisar carpetas' }))
		expect(await screen.findByText(/su nombre no coincide con ningún juego/)).toBeInTheDocument()
		expect(screen.getByText(/las mismas palabras/)).toBeInTheDocument()
		expect(screen.queryByText('Server wording')).not.toBeInTheDocument()

		await user.click(screen.getByRole('checkbox', { name: /Old/ }))
		await user.click(screen.getByRole('button', { name: /Borrar seleccionadas/ }))
		await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Confirmar' }))
		expect(await screen.findByText('No se ha podido eliminar la carpeta Old.')).toBeInTheDocument()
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

	it('lists the first hundred games without a folder and counts the rest', async () => {
		const service = await import('@/services/DataExportService')
		vi.mocked(service.analyzeFolders).mockResolvedValueOnce({
			totalGamesInDatabase: 103,
			totalFoldersInFilesystem: 0,
			difference: 103,
			potentialDuplicates: [],
			orphanFolders: [],
			missingGameFolders: Array.from({ length: 103 }, (_, index) => ({
				gameId: index + 1,
				gameName: `Game ${index + 1}`,
				expectedFolderName: `Game ${index + 1}`,
				expectedFullPath: `/share/Game ${index + 1}`,
			})),
		})
		render(<AdminDataExport />)
		await userEvent.setup().click(screen.getByRole('button', { name: 'Revisar carpetas' }))
		expect(await screen.findByText('Y 3 juegos más sin carpeta.')).toBeInTheDocument()
		expect(screen.getByText('#100 Game 100')).toBeInTheDocument()
		expect(screen.queryByText('#101 Game 101')).not.toBeInTheDocument()
	})
})
