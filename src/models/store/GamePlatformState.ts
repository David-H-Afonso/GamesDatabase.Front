import type { GamePlatform } from '@/models/api/GamePlatform'

export interface GamePlatformState {
	platforms: GamePlatform[]
	activePlatforms: GamePlatform[]
	loading: boolean
	error: string | null
	pagination: {
		page: number
		pageSize: number
		totalCount: number
		totalPages: number
		hasNextPage: boolean
		hasPreviousPage: boolean
	}
}
