import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestStore } from '@/test/utils/createTestStore'
import { createGame } from '@/test/factories'
import i18n from '@/i18n'
import { CollectionGameEditor } from './CollectionGameEditor'

const game = createGame({ id: 7, name: 'Synthetic', comment: 'Before' })

const setup = () => {
	const close = vi.fn()
	const router = createMemoryRouter(
		[
			{ path: '/', element: <p>Home</p> },
			{ path: '/library', element: <CollectionGameEditor game={game} onClose={close} onSave={vi.fn()} /> },
		],
		{ initialEntries: ['/', '/library'], initialIndex: 1 }
	)
	render(
		<Provider store={createTestStore()}>
			<RouterProvider router={router} />
		</Provider>
	)
	return { close, router }
}
const notes = () => document.querySelector<HTMLTextAreaElement>('textarea[name=comment]')!
const type = () => fireEvent.change(notes(), { target: { value: 'After' } })
const ask = () => screen.queryByRole('alertdialog')
const press = (name: RegExp) => userEvent.setup().click(screen.getByRole('button', { name }))
const escape = () => fireEvent(document.querySelector('dialog')!, new Event('cancel', { cancelable: true }))

describe('unsaved changes in the game editor', () => {
	beforeEach(async () => {
		await i18n.changeLanguage('en')
	})

	it('closes at once when nothing changed', async () => {
		const { close } = setup()
		await press(/^cancel$/i)
		expect(ask()).not.toBeInTheDocument()
		expect(close).toHaveBeenCalledTimes(1)
	})

	it.each([
		['Cancel', () => press(/^cancel$/i)],
		['the close button', () => press(/^close$/i)],
		['a close request of the browser', async () => void escape()],
		['the Escape key', async () => void fireEvent.keyDown(notes(), { key: 'Escape' })],
	])('asks before %s drops a change, and keeps it on request', async (_, leave) => {
		const { close } = setup()
		type()
		await leave()
		expect(ask()).toBeInTheDocument()
		await press(/keep editing/i)
		expect(close).not.toHaveBeenCalled()
		expect(notes()).toHaveValue('After')
		await leave()
		await press(/^discard$/i)
		expect(close).toHaveBeenCalledTimes(1)
	})

	it('holds Back until the change is discarded', async () => {
		const { router } = setup()
		type()
		await act(async () => void (await router.navigate(-1)))
		expect(ask()).toBeInTheDocument()
		expect(router.state.location.pathname).toBe('/library')
		await press(/keep editing/i)
		expect(notes()).toHaveValue('After')
		await act(async () => void (await router.navigate(-1)))
		await press(/^discard$/i)
		expect(await screen.findByText('Home')).toBeInTheDocument()
	})
})
