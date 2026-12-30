import type { GameStatus } from '@/models/api/GameStatus'

export interface GameStatusState {
	statuses: GameStatus[]
	activeStatuses: GameStatus[]
	specialStatuses: GameStatus[]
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
