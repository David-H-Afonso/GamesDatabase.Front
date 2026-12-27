import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { server } from '@/test/mocks/server'
import i18n from '@/i18n'
import { AccountAccess } from './AccountAccess'

const session = (id: string, isCurrent: boolean, device: string) => ({
	id,
	isCurrent,
	device,
	startedAt: '2026-01-02T00:00:00Z',
	lastUsedAt: '2026-02-03T00:00:00Z',
	expiresAt: '2027-02-03T00:00:00Z',
})
let sessions = [session('here', true, 'Windows Chrome/1'), session('phone', false, 'Android Firefox/1')]

describe('AccountAccess', () => {
	beforeEach(() => {
		sessions = [session('here', true, 'Windows Chrome/1'), session('phone', false, 'Android Firefox/1')]
		server.use(
			http.get(/\/api\/users\/1$/, () => HttpResponse.json({ id: 1, username: 'A', email: 'old@fixture.test' })),
			http.get(/\/api\/users\/me\/sessions$/, () => HttpResponse.json(sessions)),
			http.delete(/\/api\/users\/me\/sessions\/phone$/, () => {
				sessions = sessions.filter((item) => item.id !== 'phone')
				return new HttpResponse(null, { status: 204 })
			})
		)
	})

	it('shows the open sessions and closes another device without offering to close this one', async () => {
		const user = userEvent.setup()
		renderWithProviders(<AccountAccess userId={1} />)
		const phone = (await screen.findByText('Firefox · Android')).closest('li')!
		expect(within(screen.getByText('Chrome · Windows').closest('li')!).queryByRole('button')).not.toBeInTheDocument()
		await user.click(within(phone).getByRole('button'))
		await waitFor(() => expect(screen.queryByText('Firefox · Android')).not.toBeInTheDocument())
		expect(screen.getByRole('status')).toHaveTextContent(i18n.t('accountAccess.sessionClosed'))
	})

	it('saves the email and explains when somebody else already uses it', async () => {
		const sent = vi.fn()
		let status = 204
		server.use(
			http.put(/\/api\/users\/1$/, async ({ request }) => {
				sent(await request.json())
				return status === 204 ? new HttpResponse(null, { status }) : HttpResponse.json({ message: 'Email already in use' }, { status })
			})
		)
		const user = userEvent.setup()
		renderWithProviders(<AccountAccess userId={1} />)
		const input = await screen.findByLabelText(i18n.t('accountAccess.email'))
		await waitFor(() => expect(input).toHaveValue('old@fixture.test'))
		await user.clear(input)
		await user.type(input, 'new@fixture.test')
		await user.click(screen.getByRole('button', { name: i18n.t('accountAccess.saveEmail') }))
		expect(await screen.findByRole('status')).toHaveTextContent(i18n.t('accountAccess.emailSaved'))
		expect(sent).toHaveBeenCalledWith({ email: 'new@fixture.test' })
		status = 400
		await user.click(screen.getByRole('button', { name: i18n.t('accountAccess.saveEmail') }))
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('accountAccess.emailTaken'))
	})
})
