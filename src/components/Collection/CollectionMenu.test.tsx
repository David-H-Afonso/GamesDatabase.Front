import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { CollectionMenu } from './CollectionMenu'

const renderMenu = () => {
	const action = vi.fn()
	const view = renderWithProviders(
		<>
			<CollectionMenu label='Fixture actions'>
				{(close) => (
					<>
						<button type='button' disabled>
							Unavailable action
						</button>
						<button
							type='button'
							onClick={() => {
								close()
								action()
							}}>
							Use action
						</button>
					</>
				)}
			</CollectionMenu>
			<button type='button'>Outside</button>
		</>
	)
	return { ...view, action }
}
describe('non-modal collection action panel', () => {
	beforeEach(() => {
		vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{ width: 44, height: 44 }] as unknown as DOMRectList)
	})
	afterEach(() => {
		vi.restoreAllMocks()
	})
	it('uses a bounded portal and focuses the first enabled action, returning focus on Escape', async () => {
		const { container, action } = renderMenu(),
			user = userEvent.setup(),
			trigger = screen.getByRole('button', { name: 'Fixture actions' })
		expect(trigger).toHaveAttribute('aria-expanded', 'false')
		await user.click(trigger)
		const panel = screen.getByRole('dialog', { name: 'Fixture actions' })
		expect(container.contains(panel)).toBe(false)
		expect(trigger).toHaveAttribute('aria-controls', panel.id)
		expect(within(panel).getByRole('button', { name: 'Use action' })).toHaveFocus()
		await user.keyboard('{Escape}')
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		expect(trigger).toHaveFocus()
		expect(action).not.toHaveBeenCalled()
	})
	it('closes for an explicit action only once and keeps the original trigger as the focus target', async () => {
		const { action } = renderMenu(),
			user = userEvent.setup(),
			trigger = screen.getByRole('button', { name: 'Fixture actions' })
		await user.click(trigger)
		await user.click(screen.getByRole('button', { name: 'Use action' }))
		expect(action).toHaveBeenCalledOnce()
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		expect(trigger).toHaveFocus()
	})
	it('closes on an outside pointer, Tab leaving, a new viewport width, or page scroll without activating an action', async () => {
		const { action } = renderMenu(),
			user = userEvent.setup(),
			trigger = screen.getByRole('button', { name: 'Fixture actions' })
		await user.click(trigger)
		await user.click(screen.getByRole('button', { name: 'Outside' }))
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		await user.click(trigger)
		await user.keyboard('{Tab}')
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		await user.click(trigger)
		vi.stubGlobal('innerWidth', window.innerWidth - 200)
		fireEvent(window, new Event('resize'))
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		vi.unstubAllGlobals()
		await user.click(trigger)
		vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({ top: -80, left: 0 } as DOMRect)
		fireEvent.scroll(window)
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		expect(action).not.toHaveBeenCalled()
	})
	it('stays open for a scroll event that did not move its button', async () => {
		renderMenu()
		await userEvent.setup().click(screen.getByRole('button', { name: 'Fixture actions' }))
		fireEvent.scroll(window)
		expect(screen.getByRole('dialog', { name: 'Fixture actions' })).toBeInTheDocument()
	})
	it('opens above its trigger rather than behind the fixed mobile navigation', async () => {
		vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(300)
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			return (this.classList.contains('gdb-mobile-nav') ? { top: 730 } : { top: 456, bottom: 500, right: 300 }) as DOMRect
		})
		vi.stubGlobal('innerHeight', 800)
		const nav = document.body.appendChild(Object.assign(document.createElement('nav'), { className: 'gdb-mobile-nav' }))
		renderMenu()
		await userEvent.setup().click(screen.getByRole('button', { name: 'Fixture actions' }))
		expect(screen.getByRole('dialog').style.bottom).toBe('350px')
		nav.remove()
		vi.unstubAllGlobals()
	})
	it('stays open when only the height changes, as with a phone keyboard, and closes on a new width', async () => {
		renderMenu()
		await userEvent.click(screen.getByRole('button', { name: 'Fixture actions' }))
		const { innerWidth, innerHeight } = window
		window.innerHeight = innerHeight - 300
		fireEvent(window, new Event('resize'))
		expect(screen.getByRole('dialog')).toBeInTheDocument()
		window.innerWidth = innerWidth - 200
		fireEvent(window, new Event('resize'))
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		window.innerWidth = innerWidth
		window.innerHeight = innerHeight
	})
})
