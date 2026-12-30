import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/store/hooks', () => ({
	useAppSelector: vi.fn((selector: any) => selector({ auth: { user: { role: 'Admin' } } })),
	useAppDispatch: () => vi.fn(),
}))

vi.mock('@/store/features/auth/selector', () => ({
	selectIsAdmin: (state: any) => state.auth.user?.role === 'Admin',
}))

import { Outlet } from 'react-router-dom'

vi.mock('../AdminLayout', () => ({
	AdminLayout: () => {
		return (
			<div data-testid='admin-layout'>
				<Outlet />
			</div>
		)
	},
}))

vi.mock('../AdminPlatforms', () => ({ AdminPlatforms: () => <div>AdminPlatforms</div> }))
vi.mock('../AdminStatus', () => ({ AdminStatus: () => <div>AdminStatus</div> }))
vi.mock('../AdminPlayWith', () => ({ AdminPlayWith: () => <div>AdminPlayWith</div> }))
vi.mock('../AdminPlayedStatus', () => ({ AdminPlayedStatus: () => <div>AdminPlayedStatus</div> }))
vi.mock('../AdminDataExport', () => ({ AdminDataExport: () => <div>AdminDataExport</div> }))
vi.mock('../AdminUsers', () => ({ AdminUsers: () => <div>AdminUsers</div> }))
vi.mock('../AdminPreferences', () => ({ AdminPreferences: () => <div>AdminPreferences</div> }))
vi.mock('../AdminReplayTypes', () => ({ AdminReplayTypes: () => <div>AdminReplayTypes</div> }))
vi.mock('../AdminAuditLog', () => ({ AdminAuditLog: () => <div>AdminAuditLog</div> }))
vi.mock('../AdminBackupScheduleUsers', () => ({ default: () => <div>AdminBackupScheduleUsers</div> }))
vi.mock('../AdminSteam', () => ({ AdminSteam: () => <div>AdminSteam</div> }))

// Static import so the first test does not pay the ESM transform cost against testTimeout.
import Admin from './Admin'

describe('Admin container', () => {
	it('renders AdminLayout', () => {
		render(
			<MemoryRouter initialEntries={['/platforms']}>
				<Admin />
			</MemoryRouter>
		)
		expect(screen.getByTestId('admin-layout')).toBeInTheDocument()
	})

	it('renders AdminPlatforms at /platforms route', () => {
		render(
			<MemoryRouter initialEntries={['/platforms']}>
				<Admin />
			</MemoryRouter>
		)
		expect(screen.getByText('AdminPlatforms')).toBeInTheDocument()
	})

	it('renders AdminUsers route for admin users', () => {
		render(
			<MemoryRouter initialEntries={['/users']}>
				<Admin />
			</MemoryRouter>
		)
		expect(screen.getByText('AdminUsers')).toBeInTheDocument()
	})
})
