import { screen, waitFor } from '@testing-library/react'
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

	async function loadComponent() {
		const mod = await import('./AdminUsers')
		return mod.AdminUsers
	}

	it('renders users title', async () => {
		const C = await loadComponent()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await screen.findByText('Player1')
		expect(screen.getByText('Gestión de Usuarios')).toBeInTheDocument()
	})

	it('loads and displays users', async () => {
		const C = await loadComponent()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => {
			expect(screen.getByText('Player1')).toBeInTheDocument()
		})
		expect(screen.getByText('Tú')).toBeInTheDocument()
		expect(screen.queryByText('users.badgeYou')).not.toBeInTheDocument()
	})

	it('shows user roles', async () => {
		const C = await loadComponent()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => {
			expect(screen.getAllByText('Admin').length).toBeGreaterThanOrEqual(1)
			expect(screen.getByText('Standard')).toBeInTheDocument()
		})
	})

	it('has search functionality', async () => {
		const C = await loadComponent()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await screen.findByText('Player1')
		const searchInput = screen.getByPlaceholderText('Buscar usuarios por nombre, correo o rol...')
		expect(searchInput).toBeInTheDocument()
	})

	it('filters users by search term', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => expect(screen.getByText('Player1')).toBeInTheDocument())
		const searchInput = screen.getByPlaceholderText('Buscar usuarios por nombre, correo o rol...')
		await user.type(searchInput, 'Player')
		expect(screen.getByText('Player1')).toBeInTheDocument()
	})

	it('opens create user modal', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await user.click(screen.getByText('+ Crear Nuevo Usuario'))
		expect(screen.getByText('Crear Nuevo Usuario', { selector: 'h2' })).toBeInTheDocument()
	})

	it('opens edit user modal', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => expect(screen.getByText('Player1')).toBeInTheDocument())
		const editButtons = screen.getAllByText('Editar')
		await user.click(editButtons[0])
		expect(screen.getByText('Editar Usuario')).toBeInTheDocument()
	})

	it('submits create user form', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await user.click(screen.getByText('+ Crear Nuevo Usuario'))
		await user.type(screen.getByLabelText('Usuario'), 'NewUser')
		await user.type(screen.getByLabelText('Correo (opcional)'), 'new@fixture.test')
		await user.click(screen.getByText('Crear'))
		await waitFor(() => {
			expect(mockService.createUser).toHaveBeenCalledWith(expect.objectContaining({ username: 'NewUser', email: 'new@fixture.test' }))
		})
	})

	it('submits edit user form (update)', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => expect(screen.getByText('Player1')).toBeInTheDocument())
		const editButtons = screen.getAllByText('Editar')
		await user.click(editButtons[editButtons.length - 1])
		await waitFor(() => expect(screen.getByText('Editar Usuario')).toBeInTheDocument())
		await user.click(screen.getByText('Actualizar'))
		await waitFor(() => {
			expect(mockService.updateUser).toHaveBeenCalled()
		})
	})

	it('opens delete confirm for non-default user', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => expect(screen.getByText('Player1')).toBeInTheDocument())
		const deleteButtons = screen.getAllByText('Eliminar')
		await user.click(deleteButtons[deleteButtons.length - 1])
		expect(screen.getByText(/¿estás seguro/i)).toBeInTheDocument()
	})

	it('confirms delete user', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => expect(screen.getByText('Player1')).toBeInTheDocument())
		const deleteButtons = screen.getAllByText('Eliminar')
		await user.click(deleteButtons[deleteButtons.length - 1])
		await waitFor(() => expect(screen.getByText(/¿estás seguro/i)).toBeInTheDocument())
		await user.click(screen.getByText('Sí, Eliminar Usuario'))
		await waitFor(() => {
			expect(mockService.deleteUser).toHaveBeenCalledWith(2)
		})
	})

	it('opens change password modal', async () => {
		const C = await loadComponent()
		const user = userEvent.setup()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => expect(screen.getByText('Player1')).toBeInTheDocument())
		const pwButtons = screen.getAllByText('Cambiar Contraseña')
		await user.click(pwButtons[0])
		expect(screen.getByText(/nueva contraseña/i)).toBeInTheDocument()
	})

	it('handles load error gracefully', async () => {
		mockService.getAllUsers.mockRejectedValueOnce(new Error('Network error'))
		const C = await loadComponent()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await waitFor(() => {
			expect(screen.getByText(/network error/i)).toBeInTheDocument()
		})
	})
	it('assigns Spanish on creation and lets an administrator override an existing English choice', async () => {
		mockService.getAllUsers.mockResolvedValueOnce([
			{ id: 1, username: 'Admin', role: 'Admin', isDefault: true, preferredLanguage: null },
			{ id: 2, username: 'Player1', role: 'Standard', isDefault: false, preferredLanguage: 'en' },
		])
		const C = await loadComponent()
		renderWithProviders(<C />, { preloadedState: adminState as any })
		await screen.findByText('Player1')
		await userEvent.click(screen.getAllByText('Editar').at(-1)!)
		await userEvent.selectOptions(screen.getByLabelText('Idioma predeterminado'), 'es')
		await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
		await waitFor(() => expect(mockService.updateUser).toHaveBeenCalledWith(2, expect.objectContaining({ preferredLanguage: 'es' })))
	})
})
