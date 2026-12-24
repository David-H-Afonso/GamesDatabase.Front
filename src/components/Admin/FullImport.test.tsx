import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FullImport } from './FullImport'
import { ConfirmDialog } from '@/components/elements'
import type { ImportSummary } from '@/services/DataExportService'
import { useState, type ReactNode } from 'react'

vi.mock('@/services/DataExportService', () => ({
	downloadBlob: vi.fn(),
	downloadSafetyCopy: vi.fn(),
	importFullDatabase: vi.fn(),
	listSafetyCopies: vi.fn(),
	previewImport: vi.fn(),
	previewSafetyCopyRestore: vi.fn(),
	restoreSafetyCopy: vi.fn(),
}))

vi.mock('@/hooks/useGames', () => ({ useGames: () => ({ refreshGames: vi.fn(), filters: {} }) }))

const summary = (over: Partial<ImportSummary> = {}): ImportSummary => ({
	copyDate: '2026-08-03T12:00:00Z',
	confirmation: 'CODE-1',
	added: 3,
	overwritten: 2,
	removed: 0,
	newerThanCopy: 2,
	editedSince: 0,
	kept: 0,
	skipped: 0,
	omittedInCopy: 0,
	omittedNow: [],
	warnings: [],
	tables: [{ table: 'Game', added: 3, overwritten: 2, removed: 0, newerThanCopy: 2 }],
	...over,
})

const messages = vi.fn()

const Screen = () => {
	const [dialog, setDialog] = useState<{ title: string; message: ReactNode; resolve: (value: boolean) => void } | null>(null)
	const answer = (value: boolean) => {
		dialog?.resolve(value)
		setDialog(null)
	}
	return (
		<>
			<FullImport disabled={false} onBusy={vi.fn()} showMessage={messages} askConfirm={(title, message) => new Promise<boolean>((resolve) => setDialog({ title, message, resolve }))} />
			<ConfirmDialog isOpen={dialog !== null} title={dialog?.title ?? ''} message={dialog?.message} onConfirm={() => answer(true)} onCancel={() => answer(false)} />
		</>
	)
}

const service = () => import('@/services/DataExportService')
const applied = { safetyCopyId: '1', summary: summary(), result: { message: 'ok', catalogs: {} as never, games: { imported: 3, updated: 2 } } }

const chooseFile = async (user: ReturnType<typeof userEvent.setup>, container: HTMLElement) =>
	user.upload(container.querySelector<HTMLInputElement>('#csv-full-import')!, new File(['x'], 'copy.csv', { type: 'text/csv' }))

describe('FullImport', () => {
	beforeEach(async () => {
		vi.clearAllMocks()
		const api = await service()
		vi.mocked(api.listSafetyCopies).mockResolvedValue([])
		vi.mocked(api.previewImport).mockResolvedValue(summary())
		vi.mocked(api.importFullDatabase).mockResolvedValue(applied)
	})

	it('shows the copy date and what changes, and writes only after confirming', async () => {
		const user = userEvent.setup()
		const { container } = render(<Screen />)
		await chooseFile(user, container)

		const dialog = await screen.findByRole('alertdialog')
		expect(dialog).toHaveTextContent('2026')
		expect(dialog).toHaveTextContent('Elementos que se añadirán: 3. Que se sobrescribirán: 2.')
		const api = await service()
		expect(api.importFullDatabase).not.toHaveBeenCalled()

		await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
		await vi.waitFor(() => expect(api.importFullDatabase).toHaveBeenCalledWith(expect.any(File), 'CODE-1'))
	})

	it('writes nothing when the summary is cancelled', async () => {
		const user = userEvent.setup()
		const { container } = render(<Screen />)
		await chooseFile(user, container)

		await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }))

		expect((await service()).importFullDatabase).not.toHaveBeenCalled()
	})

	it('says when the copy has no date', async () => {
		vi.mocked((await service()).previewImport).mockResolvedValue(summary({ copyDate: null }))
		const user = userEvent.setup()
		const { container } = render(<Screen />)
		await chooseFile(user, container)

		expect(await screen.findByRole('alertdialog')).toHaveTextContent('La copia no indica cuándo se hizo.')
	})

	it('asks again with a new summary when the library changed before confirming', async () => {
		const api = await service()
		vi.mocked(api.previewImport)
			.mockResolvedValueOnce(summary())
			.mockResolvedValueOnce(summary({ confirmation: 'CODE-2', overwritten: 4 }))
		vi.mocked(api.importFullDatabase).mockRejectedValueOnce(Object.assign(new Error('changed'), { status: 409, code: 'importStateChanged' }))
		const user = userEvent.setup()
		const { container } = render(<Screen />)
		await chooseFile(user, container)
		await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Confirmar' }))

		const again = await screen.findByRole('alertdialog', { name: /Tu biblioteca ha cambiado/ })
		expect(again).toHaveTextContent('Que se sobrescribirán: 4.')
		await user.click(within(again).getByRole('button', { name: 'Confirmar' }))
		await vi.waitFor(() => expect(api.importFullDatabase).toHaveBeenLastCalledWith(expect.any(File), 'CODE-2'))
	})

	it('says nothing was imported when the previous copy could not be saved', async () => {
		vi.mocked((await service()).importFullDatabase).mockRejectedValueOnce(Object.assign(new Error('no'), { status: 500, code: 'safetyCopyFailed' }))
		const user = userEvent.setup()
		const { container } = render(<Screen />)
		await chooseFile(user, container)
		await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Confirmar' }))

		await vi.waitFor(() => expect(messages).toHaveBeenCalledWith(expect.stringContaining('No se ha importado nada'), 'error'))
	})

	it('undoes an import from its saved copy after confirming', async () => {
		const api = await service()
		vi.mocked(api.listSafetyCopies).mockResolvedValue([{ id: 'c1', createdAt: '2026-12-24T10:00:00Z', kind: 'import', source: 'copy.csv', size: 10, added: 3, overwritten: 2, removed: 0, canUndo: true }])
		vi.mocked(api.previewSafetyCopyRestore).mockResolvedValue(summary({ added: 0, overwritten: 2, removed: 3, editedSince: 1 }))
		const user = userEvent.setup()
		render(<Screen />)

		await user.click(await screen.findByRole('button', { name: /Deshacer lo que siguió/ }))
		const dialog = await screen.findByRole('alertdialog')
		expect(dialog).toHaveTextContent('Se quitan: 3.')
		expect(dialog).toHaveTextContent('ese cambio se perderá')
		expect(api.restoreSafetyCopy).not.toHaveBeenCalled()

		await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
		await vi.waitFor(() => expect(api.restoreSafetyCopy).toHaveBeenCalledWith('c1', 'CODE-1'))
	})
})
