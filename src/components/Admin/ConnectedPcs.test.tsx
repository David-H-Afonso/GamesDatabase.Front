import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { server } from '@/test/mocks/server'
import i18n from '@/i18n'
import { ConnectedPcs } from './ConnectedPcs'

const list = /\/api\/integrations\/companion\/v1\/devices$/
const one = /\/api\/integrations\/companion\/v1\/devices\/desk$/
const text = (key: string, values = {}) => i18n.t(`entryflows.companion.devices.${key}`, values)
const pc = (id: string, deviceName: string, extra = {}) => ({
	id,
	deviceName,
	scope: 'sessions.write catalog.match.read',
	createdAt: '2026-01-02T00:00:00Z',
	lastUsedAt: '2026-02-03T00:00:00Z',
	expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
	...extra,
})

describe('ConnectedPcs', () => {
	it('shows only the PCs that are still connected and removes one after confirming', async () => {
		const removed = vi.fn()
		server.use(
			http.get(list, () =>
				HttpResponse.json([pc('desk', 'Fixture desk'), pc('sofa', 'Fixture sofa'), pc('old', 'Fixture old', { expiresAt: '2026-01-01T00:00:00Z' }), pc('gone', 'Fixture gone', { revokedAt: '2026-01-03T00:00:00Z' })])
			),
			http.delete(one, () => {
				removed()
				return new HttpResponse(null, { status: 204 })
			})
		)
		const user = userEvent.setup()
		renderWithProviders(<ConnectedPcs />)
		await user.click(await screen.findByRole('button', { name: text('removeNamed', { name: 'Fixture desk' }) }))
		expect(screen.getAllByRole('listitem')).toHaveLength(2)
		const dialog = screen.getByRole('alertdialog')
		await user.click(within(dialog).getByRole('button', { name: i18n.t('common.cancel') }))
		expect(removed).not.toHaveBeenCalled()
		await user.click(screen.getByRole('button', { name: text('removeNamed', { name: 'Fixture desk' }) }))
		await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: text('remove') }))
		expect(await screen.findByRole('status')).toHaveTextContent(text('removed', { name: 'Fixture desk' }))
		expect(screen.queryByText('Fixture desk')).not.toBeInTheDocument()
		expect(screen.getByText('Fixture sofa')).toBeInTheDocument()
		expect(removed).toHaveBeenCalledTimes(1)
	})

	it('accepts that another screen removed it first, but keeps it listed on any other failure', async () => {
		let status = 503
		server.use(
			http.get(list, () => HttpResponse.json([pc('desk', 'Fixture desk')])),
			http.delete(one, () => HttpResponse.json({}, { status }))
		)
		const user = userEvent.setup()
		renderWithProviders(<ConnectedPcs />)
		const remove = async () => {
			await user.click(await screen.findByRole('button', { name: text('removeNamed', { name: 'Fixture desk' }) }))
			await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: text('remove') }))
		}
		await remove()
		expect(await screen.findByRole('alert')).toHaveTextContent(text('removeError'))
		expect(screen.getByText('Fixture desk')).toBeInTheDocument()
		status = 404
		await remove()
		expect(await screen.findByText(text('empty'))).toBeInTheDocument()
	})

	it('stays hidden where GDB Companion is off and offers to retry a failed read', async () => {
		let status = 404
		server.use(http.get(list, () => (status === 200 ? HttpResponse.json([]) : HttpResponse.json({}, { status }))))
		const hidden = renderWithProviders(<ConnectedPcs />)
		await waitFor(() => expect(hidden.container).toBeEmptyDOMElement())
		hidden.unmount()
		status = 503
		renderWithProviders(<ConnectedPcs />)
		expect(await screen.findByRole('alert')).toHaveTextContent(text('loadError'))
		status = 200
		await userEvent.click(screen.getByRole('button', { name: i18n.t('common.retry') }))
		expect(await screen.findByText(text('empty'))).toBeInTheDocument()
	})
})
