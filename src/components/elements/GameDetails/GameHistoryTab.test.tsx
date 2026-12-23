import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import i18n from '@/i18n'

const mockEntries = [
	{
		id: 1,
		actionType: 'Created',
		description: 'Game created',
		oldValue: null,
		newValue: 'Dark Souls',
		changedAt: '2023-01-01T00:00:00Z',
	},
	{
		id: 2,
		actionType: 'Updated',
		field: 'Status',
		description: 'Status changed',
		oldValue: 'Playing',
		newValue: 'Completed',
		changedAt: '2023-06-01T00:00:00Z',
	},
]

const mockGetHistoryByGameId = vi.fn().mockResolvedValue({ data: mockEntries })
const mockDeleteHistoryEntry = vi.fn().mockResolvedValue(undefined)
const mockClearGameHistory = vi.fn().mockResolvedValue(undefined)

vi.mock('@/services/GameHistoryService', () => ({
	getHistoryByGameId: (...args: any[]) => mockGetHistoryByGameId(...args),
	deleteHistoryEntry: (...args: any[]) => mockDeleteHistoryEntry(...args),
	clearGameHistory: (...args: any[]) => mockClearGameHistory(...args),
}))

vi.mock('./GameHistoryTab.scss', () => ({}))

describe('GameHistoryTab', () => {
	const user = userEvent.setup()

	beforeEach(() => {
		vi.clearAllMocks()
		mockGetHistoryByGameId.mockResolvedValue({ data: mockEntries })
	})

	it('shows loading state initially', async () => {
		// Make the fetch hang
		mockGetHistoryByGameId.mockReturnValue(new Promise(() => {}))
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		expect(screen.getByText('Cargando historial...')).toBeInTheDocument()
	})

	it('renders history entries after loading', async () => {
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('2 entradas')).toBeInTheDocument()
		})

		expect(screen.getByText('Creado')).toBeInTheDocument()
		expect(screen.getAllByText(/Dark Souls/).length).toBeGreaterThanOrEqual(1)
		expect(screen.getByText('Actualizado')).toBeInTheDocument()
		expect(screen.getByText(/Estado cambiado de/)).toBeInTheDocument()
	})

	it('shows old → new values for updated entries', async () => {
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('Playing')).toBeInTheDocument()
		})

		expect(screen.getByText('→')).toBeInTheDocument()
		expect(screen.getByText('Completed')).toBeInTheDocument()
	})

	it('shows empty state when no entries', async () => {
		mockGetHistoryByGameId.mockResolvedValue({ data: [] })
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('Sin historial registrado.')).toBeInTheDocument()
		})
	})

	it('names additive-time history and localizes its boolean values without changing stored entries', async () => {
		const entry = { id: 9, field: 'ManualPlaytimeIsAdditive', actionType: 'Updated', oldValue: 'False', newValue: 'True', changedAt: '2026-11-26T00:00:00Z' }
		mockGetHistoryByGameId.mockResolvedValue({ data: [entry] })
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gallery gameId={1} />)
		expect(await screen.findByText(i18n.t('gallery.detail.addManualToSteam'), { selector: '.ght-field' })).toBeInTheDocument()
		await user.click(screen.getByText(i18n.t('gallery.tabs.values')))
		expect(screen.getByText('Sí')).toBeVisible()
		expect(screen.getByText('No')).toBeVisible()
		expect(screen.queryByText('ManualPlaytimeIsAdditive')).not.toBeInTheDocument()
		expect(entry.oldValue).toBe('False')
		expect(entry.newValue).toBe('True')
		expect(mockDeleteHistoryEntry).not.toHaveBeenCalled()
		expect(mockClearGameHistory).not.toHaveBeenCalled()
	})

	it('deletes a single entry when × button is clicked', async () => {
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('2 entradas')).toBeInTheDocument()
		})

		const deleteBtns = screen.getAllByTitle('Eliminar entrada')
		await user.click(deleteBtns[0])

		expect(mockDeleteHistoryEntry).toHaveBeenCalledWith(1, 1)
	})

	it('clears all history after confirming in the dialog', async () => {
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('Limpiar todo')).toBeInTheDocument()
		})

		await user.click(screen.getByText('Limpiar todo'))
		await user.click(screen.getByRole('button', { name: 'Eliminar' }))

		expect(mockClearGameHistory).toHaveBeenCalledWith(1)
	})

	it('does not clear history when the confirmation is cancelled', async () => {
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('Limpiar todo')).toBeInTheDocument()
		})

		await user.click(screen.getByText('Limpiar todo'))
		await user.click(screen.getByRole('button', { name: 'Cancelar' }))

		expect(mockClearGameHistory).not.toHaveBeenCalled()
		expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
	})

	it('does not show "Borrar todo" when no entries', async () => {
		mockGetHistoryByGameId.mockResolvedValue({ data: [] })
		const { GameHistoryTab } = await import('./GameHistoryTab')
		renderWithProviders(<GameHistoryTab gameId={1} />)

		await waitFor(() => {
			expect(screen.getByText('Sin historial registrado.')).toBeInTheDocument()
		})

		expect(screen.queryByText('Borrar todo')).not.toBeInTheDocument()
	})
})
