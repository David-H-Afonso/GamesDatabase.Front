import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/utils/renderWithProviders'

const mockService = vi.hoisted(() => ({
	getAllUsers: vi.fn().mockResolvedValue([
		{ id: 1, username: 'Admin', role: 'Admin', isDefault: true },
		{ id: 2, username: 'Player1', role: 'Standard', isDefault: false },
	]),
	createUser: vi.fn().mockResolvedValue({ id: 3, username: 'New', role: 'Standard' }),
	updateUser: vi.fn().mockResolvedValue(undefined),
	deleteUser: vi.fn().mockResolvedValue(undefined),
	changePassword: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/services/UserService', () => ({
	userService: mockService,
}))

vi.mock('./AdminUsers.scss', () => ({}))

const adminState = {
	auth: {
		isAuthenticated: true,
		user: { id: 1, username: 'Admin', role: 'Admin' },
		token: 'tok',
		refreshToken: null,
		loading: false,
		error: null,
	},
}

describe('AdminUsers', () => {
	beforeEach(() => vi.clearAllMocks())

	const renderUsers = async () => {
		const { AdminUsers } = await import('./AdminUsers')
		renderWithProviders(<AdminUsers />, { preloadedState: adminState as any })
		return userEvent.setup()
	}
	const edit = async (user: Awaited<ReturnType<typeof renderUsers>>, name: string) => {
		await user.click(await screen.findByRole('button', { name: `Editar a ${name}` }))
		return within(await screen.findByRole('dialog', { name: 'Editar usuario' }))
	}

	it('lists every account with its role and marks the current one', async () => {
		await renderUsers()
		expect(await screen.findByRole('button', { name: 'Editar a Player1' })).toHaveTextContent('Usuario')
		expect(screen.getByRole('button', { name: 'Editar a Admin' })).toHaveTextContent('Administrador')
		expect(screen.getByText('Tú')).toBeInTheDocument()
	})

	it('only offers the search with many accounts', async () => {
		mockService.getAllUsers.mockResolvedValueOnce(Array.from({ length: 8 }, (_, index) => ({ id: index + 1, username: `Player${index + 1}`, role: 'Standard', isDefault: false })))
		const user = await renderUsers()
		await user.type(await screen.findByRole('searchbox'), 'player8')
		expect(screen.getAllByRole('button', { name: /Editar a/ })).toHaveLength(1)
	})

	it('creates a user', async () => {
		const user = await renderUsers()
		await user.click(await screen.findByRole('button', { name: 'Crear usuario' }))
		const sheet = within(await screen.findByRole('dialog', { name: 'Nuevo usuario' }))
		await user.type(sheet.getByLabelText('Nombre de usuario'), 'NewUser')
		await user.type(sheet.getByLabelText(/^Correo/), 'new@fixture.test')
		await user.click(sheet.getByRole('button', { name: 'Crear usuario' }))
		await waitFor(() => expect(mockService.createUser).toHaveBeenCalledWith(expect.objectContaining({ username: 'NewUser', email: 'new@fixture.test' })))
		expect(await screen.findByText('NewUser ya puede entrar.')).toBeInTheDocument()
	})

	it('changes the name and the language without touching the photo or the password', async () => {
		const user = await renderUsers()
		const sheet = await edit(user, 'Player1')
		await user.clear(sheet.getByLabelText('Nombre de usuario'))
		await user.type(sheet.getByLabelText('Nombre de usuario'), 'Marta')
		await user.selectOptions(sheet.getByLabelText('Idioma predeterminado'), 'es')
		await user.click(sheet.getByRole('button', { name: 'Guardar cambios' }))
		await waitFor(() => expect(mockService.updateUser).toHaveBeenCalledWith(2, expect.objectContaining({ username: 'Marta', preferredLanguage: 'es' })))
		expect(mockService.updateUser.mock.calls[0][1]).not.toHaveProperty('avatarUrl')
		expect(mockService.changePassword).not.toHaveBeenCalled()
	})

	it('changes the password from the same screen', async () => {
		const user = await renderUsers()
		const sheet = await edit(user, 'Player1')
		await user.type(sheet.getByLabelText(/^Nueva contraseña/), 'fixture-pass')
		await user.click(sheet.getByRole('button', { name: 'Guardar cambios' }))
		await waitFor(() => expect(mockService.changePassword).toHaveBeenCalled())
		expect(mockService.changePassword.mock.calls[0][0]).toBe(2)
	})

	it('deletes only after saying what is lost', async () => {
		const user = await renderUsers()
		const sheet = await edit(user, 'Player1')
		await user.click(sheet.getByRole('button', { name: 'Eliminar usuario' }))
		expect(sheet.getByText(/Se borrarán Player1 y todo lo suyo/)).toBeInTheDocument()
		expect(mockService.deleteUser).not.toHaveBeenCalled()
		await user.click(sheet.getByRole('button', { name: 'Eliminar para siempre' }))
		await waitFor(() => expect(mockService.deleteUser).toHaveBeenCalledWith(2))
	})

	it('does not offer to delete your own account', async () => {
		const user = await renderUsers()
		const sheet = await edit(user, 'Admin')
		expect(sheet.queryByRole('button', { name: 'Eliminar usuario' })).not.toBeInTheDocument()
	})

	it('says when the users could not be loaded and tries again', async () => {
		mockService.getAllUsers.mockRejectedValueOnce(new Error('Network error'))
		const user = await renderUsers()
		expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los usuarios.')
		await user.click(screen.getByRole('button', { name: /reintentar|volver a/i }))
		expect(await screen.findByRole('button', { name: 'Editar a Player1' })).toBeInTheDocument()
	})
})
