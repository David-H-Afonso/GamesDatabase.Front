import type { GamePlayedStatus } from '@/models/api/GamePlayedStatus'

export interface GamePlayedStatusState {
	playedStatuses: GamePlayedStatus[]
	activePlayedStatuses: GamePlayedStatus[]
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
