import { act, render, screen } from '@testing-library/react'
import i18n from '@/i18n'
import { BUSY_NOTICE_MS, SavingNotice } from './SavingNotice'

describe('SavingNotice', () => {
	beforeEach(async () => {
		await i18n.changeLanguage('es')
		vi.useFakeTimers()
	})
	afterEach(() => vi.useRealTimers())

	it('says it is saving at once and, after a while, that the database is busy', () => {
		render(<SavingNotice />)
		expect(screen.getByRole('status')).toHaveTextContent('Guardando')
		act(() => vi.advanceTimersByTime(BUSY_NOTICE_MS))
		expect(screen.getByRole('status')).toHaveTextContent('La base está ocupada, sigo intentándolo')
	})

	it('stays quiet until the wait is long where the control already says it is saving', () => {
		render(<SavingNotice slowOnly />)
		expect(screen.queryByRole('status')).not.toBeInTheDocument()
		act(() => vi.advanceTimersByTime(BUSY_NOTICE_MS))
		expect(screen.getByRole('status')).toHaveTextContent('La base está ocupada')
	})

	it('joins the layer of an open dialog so the dialog cannot cover it', () => {
		render(
			<dialog open>
				<div data-gdb-modal-layer data-testid='layer' />
				<SavingNotice />
			</dialog>
		)
		expect(screen.getByTestId('layer')).toContainElement(screen.getByRole('status'))
	})
})
