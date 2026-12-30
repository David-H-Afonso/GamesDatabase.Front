import type { GameReplayType } from '@/models/api/GameReplayType'

export interface GameReplayTypeState {
	replayTypes: GameReplayType[]
	activeReplayTypes: GameReplayType[]
	specialReplayType: GameReplayType | null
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
