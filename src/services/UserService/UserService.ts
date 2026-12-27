import { customFetch } from '@/utils/customFetch'
import { environment } from '@/environments'
import type { User, UserCreateDto, UserSession, UserUpdateDto, ChangePasswordDto } from '@/models/api/User'

/** Anonymous initial-setup state returned by the API. */
export interface SetupStatus {
	defaultCredentialsAvailable: boolean
	defaultUsername?: string | null
}

/**
 * User Management Service
 * Handles CRUD operations for users (Admin only, except for reading own data)
 */
class UserService {
	/**
	 * Anonymous check for whether the seeded default admin still has no password,
	 * so the login screen may safely offer the bootstrap sign-in. Never returns
	 * real, user-chosen account names.
	 */
	async getSetupStatus(): Promise<SetupStatus> {
		return await customFetch<SetupStatus>(environment.apiRoutes.users.setupStatus)
	}

	/**
	 * Get all users (Admin only)
	 */
	async getAllUsers(): Promise<User[]> {
		const response = await customFetch<User[]>(environment.apiRoutes.users.base)
		return response
	}

	/**
	 * Get user by ID (Admin or the user themselves)
	 */
	async getUserById(id: number, signal?: AbortSignal): Promise<User> {
		const response = signal ? await customFetch<User>(environment.apiRoutes.users.byId(id), { signal }) : await customFetch<User>(environment.apiRoutes.users.byId(id))
		return response
	}

	/**
	 * Create a new user (Admin only)
	 * Note: When a user is created, default catalog data is automatically seeded
	 */
	async createUser(data: UserCreateDto): Promise<User> {
		const response = await customFetch<User>(environment.apiRoutes.users.create, {
			method: 'POST',
			body: data,
		})
		return response
	}

	async updateUser(id: number, data: UserUpdateDto, signal?: AbortSignal): Promise<void> {
		await customFetch<void>(environment.apiRoutes.users.update(id), {
			method: 'PUT',
			body: data,
			...(signal ? { signal } : {}),
		})
	}

	/**
	 * Delete a user (Admin only)
	 * Note: Deleting a user cascades and deletes all their data (games, platforms, etc.)
	 * Cannot delete the default admin or the last admin
	 */
	async deleteUser(id: number): Promise<void> {
		await customFetch<void>(environment.apiRoutes.users.delete(id), {
			method: 'DELETE',
		})
	}

	/**
	 * Change a user's password
	 * - Admin: Can change any user's password
	 * - Standard: Can only change their own password
	 */
	async changePassword(id: number, data: ChangePasswordDto): Promise<void> {
		await customFetch<void>(environment.apiRoutes.users.changePassword(id), {
			method: 'POST',
			body: data,
		})
	}

	/** Open sessions of the signed-in user. */
	async getSessions(): Promise<UserSession[]> {
		return customFetch<UserSession[]>(environment.apiRoutes.users.sessions)
	}

	async closeSession(id: string): Promise<void> {
		await customFetch<void>(environment.apiRoutes.users.session(id), { method: 'DELETE' })
	}

	/** Closes every session of the signed-in user except this one. */
	async closeOtherSessions(): Promise<void> {
		await customFetch<void>(environment.apiRoutes.users.sessions, { method: 'DELETE' })
	}
}

export const userService = new UserService()
