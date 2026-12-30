import type { GamePlayWith } from '@/models/api/GamePlayWith'

export interface GamePlayWithState {
	playWithOptions: GamePlayWith[]
	activePlayWithOptions: GamePlayWith[]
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
