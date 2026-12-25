import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { ComponentType } from 'react'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/mocks/server'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { AdminPlatforms } from './AdminPlatforms'
import { AdminPlayWith } from './AdminPlayWith'
import { AdminPlayedStatus } from './AdminPlayedStatus'
import { AdminStatus } from './AdminStatus'

const item = { id: 1, name: 'Synthetic', isActive: true, color: '#336699', sortOrder: 1, statusType: 'None', isDefault: false, isSpecialStatus: false }
const paged = { data: [item], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 }

const remove = async (route: string, Screen: ComponentType, body: object) => {
	server.use(
		http.get(`*/api/${route}`, () => HttpResponse.json(paged)),
		http.get(`*/api/gamestatus/special`, () => HttpResponse.json([])),
		http.delete(`*/api/${route}/1`, () => HttpResponse.json(body, { status: 400 }))
	)
	renderWithProviders(<Screen />)
	const user = userEvent.setup()
	await user.click((await screen.findAllByRole('button', { name: 'Eliminar' }))[0])
	await user.click((await screen.findByRole('alertdialog')).querySelector<HTMLButtonElement>('.btn-danger')!)
}

describe('deleting a catalog entry that is in use', () => {
	it.each([
		['gameplatforms', AdminPlatforms],
		['gamestatus', AdminStatus],
		['gameplaywith', AdminPlayWith],
		['gameplayedstatus', AdminPlayedStatus],
	])('says how many games use it (%s)', async (route, Screen) => {
		await remove(route, Screen, { message: 'No se puede eliminar', gamesCount: 7 })
		expect(await screen.findByText('No se puede eliminar: 7 juegos lo usan. Cámbialos antes.')).toBeInTheDocument()
		await waitFor(() => expect(screen.queryByText(/no se pudo actualizar el catálogo/i)).not.toBeInTheDocument())
		expect(screen.getByText('Synthetic')).toBeInTheDocument()
	})

	it('says that a special status in use cannot be deleted', async () => {
		await remove('gamestatus', AdminStatus, { message: 'No se puede eliminar un estado especial activo', statusType: 'Fulfilled', isDefault: true })
		expect(await screen.findByText(/es un estado especial en uso/i)).toBeInTheDocument()
	})
})
