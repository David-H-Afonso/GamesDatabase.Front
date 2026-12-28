/**
 * User roles in the system
 */
export type UserRole = 'Admin' | 'Standard'
export type UserLanguage = 'en' | 'es'

/**
 * User entity from API
 */
export interface User {
	id: number
	username: string
	email?: string | null
	role: UserRole
	isDefault: boolean
	hasPassword: boolean
	useScoreColors: boolean
	scoreProvider: string
	showPriceComparisonIcon: boolean
	tutorialEnabled?: boolean
	preferredLanguage?: UserLanguage | null
	avatarUrl?: string | null
	steamId?: string
	steamNickname?: string
	steamAvatarUrl?: string
	steamLinkedAt?: string
	createdAt: string
	updatedAt: string
}

export interface LoginRequest {
	username: string
	password: string
}

export interface LoginResponse {
	userId: number
	username: string
	role: UserRole
	token: string
	refreshToken: string
	preferredLanguage?: UserLanguage | null
	avatarUrl?: string | null
	steamId?: string
	steamNickname?: string
	steamAvatarUrl?: string
}

export interface UserSession {
	id: string
	device?: string | null
	startedAt: string
	lastUsedAt: string
	expiresAt: string
	isCurrent: boolean
}

export interface UserCreateDto {
	username: string
	email?: string
	password?: string
	role: UserRole
	tutorialEnabled?: boolean
	preferredLanguage?: UserLanguage | null
}

export interface UserUpdateDto {
	username?: string
	/** An empty value removes the email; leave it out to keep it. */
	email?: string
	/** Small photo as a data URL; an empty value removes it. */
	avatarUrl?: string
	role?: UserRole
	useScoreColors?: boolean
	scoreProvider?: string
	showPriceComparisonIcon?: boolean
	tutorialEnabled?: boolean
	preferredLanguage?: UserLanguage | null
}

export interface ChangePasswordDto {
	newPassword: string
}
