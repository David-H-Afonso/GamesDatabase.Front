import type { NameSearch } from './NameSearch'

export type ManualCompletion = 'none' | 'completed' | 'full'

export interface Game {
	comment?: string
	completion?: number // estimated completionist duration in hours, not a percentage
	cover?: string
	critic?: number // 0-100
	criticProvider?: string // 'Metacritic' | 'OpenCritic' | 'SteamDB'
	finished?: string // ISO date string
	grade?: number // 0-100
	id: number
	hero?: string
	logo?: string
	name: string
	developer?: string | null
	platformId?: number
	platformName?: string
	platformLogo?: string
	playWithIds: number[] // Changed to array
	playWithNames: string[] // Changed to array
	playedStatusId?: number
	playedStatusName?: string
	released?: string // ISO date string
	score?: number // calculated /10; not the personal grade
	started?: string // ISO date string
	statusId: number
	statusName?: string
	story?: number // estimated main-story duration in hours
	createdAt?: string // ISO date string - when the game was created
	updatedAt?: string // ISO date string - when the game was last modified
	isCheaperByKey?: boolean // true if game is cheaper by key, false if cheaper in official store
	keyStoreUrl?: string // URL to key store (only if isCheaperByKey is true)
	favorite: boolean
	isSample?: boolean
	sampleArtworkKey?: string | null
	steamAppId?: number
	steamPlaytimeForever?: number // minutes
	steamPlaytime2Weeks?: number // minutes
	steamLastSynced?: string // ISO date string
	steamAchievementsUnlocked?: number
	steamAchievementsTotal?: number
	steamSetsCompleted?: number
	steamSetsTotal?: number
	steamCompletionPreserved?: boolean
	isCompleted?: boolean
	isFullyCompleted?: boolean
	steamFinishedSource?: 'steam' | 'manual' | string
	steamFinishedLastValue?: string
	steamFinishedSyncedAt?: string
	steamFinishedRejectedValue?: string
	manualPlaytimeMinutes?: number | null
	manualPlaytimeIsAdditive?: boolean
	isManuallyCompleted?: boolean
	manualCompletion?: ManualCompletion
}

// DTOs for create and update operations
export interface GameCreateDto {
	creationRequestId?: string
	statusId: number
	name: string
	developer?: string
	grade?: number
	critic?: number
	criticProvider?: string
	story?: number
	completion?: number
	// score is calculated by the backend, not provided on create
	platformId?: number
	released?: string
	started?: string
	finished?: string
	comment?: string
	playWithIds?: number[] // Changed to array
	playedStatusId?: number
	logo?: string
	hero?: string
	cover?: string
	isCheaperByKey?: boolean
	keyStoreUrl?: string
	favorite?: boolean
	steamAppId?: number
	manualPlaytimeMinutes?: number
	manualPlaytimeIsAdditive?: boolean
	isManuallyCompleted?: boolean
	manualCompletion?: ManualCompletion
}

type NonNullableGamePatchKeys = 'name' | 'statusId' | 'favorite' | 'isManuallyCompleted' | 'manualCompletion' | 'playWithIds' | 'manualPlaytimeIsAdditive'
export type GameUpdateDto = Partial<Pick<GameCreateDto, NonNullableGamePatchKeys>> & {
	[K in Exclude<keyof GameCreateDto, NonNullableGamePatchKeys | 'creationRequestId'>]?: GameCreateDto[K] | null
} & { id?: number; artworkChoiceTokens?: Partial<Record<'logo' | 'hero' | 'cover', string>> }

export interface BulkUpdateGameDto {
	gameIds: number[]
	statusId?: number
	platformId?: number
	playWithIds?: number[]
	/** What to do with playWithIds. The API replaces them when it is missing. */
	playWithMode?: 'add' | 'replace' | 'remove'
	comment?: string
	commentMode?: 'append' | 'replace'
	playedStatusId?: number
	isCheaperByKey?: boolean
	favorite?: boolean
	grade?: number
	started?: string
	finished?: string
	released?: string
	developer?: string
	manualCompletion?: ManualCompletion
	/** Fields to empty. A missing value leaves the field as it is. */
	clear?: string[]
}

export interface BulkUpdateResult {
	updatedCount: number
	totalRequested: number
}

export interface GameSummaryStatus {
	statusId: number
	statusName: string
	count: number
}

export interface GameSummary {
	totalGames: number
	lastUpdatedAt?: string
	byStatus: GameSummaryStatus[]
}

export interface GameStatusPatchDto {
	statusId: number
}

// Query parameters for API requests
export type SortByKey =
	| 'name'
	| 'grade'
	| 'critic'
	| 'comment'
	| 'platform'
	| 'playWith'
	| 'playedStatus'
	| 'released'
	| 'started'
	| 'finished'
	| 'score'
	| 'storyDuration'
	| 'completionDuration'
	| 'status'
	| 'createdat'
	| 'updatedat'
	| 'steamPlaytimeForever'
	| string

export interface QueryParameters {
	page?: number
	pageSize?: number
	search?: string
	sortBy?: SortByKey
	sortDescending?: boolean
	isActive?: boolean
}

export interface GameQueryParameters extends QueryParameters {
	nameSearch?: NameSearch
	searchMetadata?: boolean
	maxStory?: number
	/** Only the games of this playlist; the other filters still apply. */
	playlistId?: number
	statusId?: number
	platformId?: number
	playWithId?: number
	playedStatusId?: number
	minGrade?: number
	maxGrade?: number
	released?: string
	started?: string
	finished?: string
	// Year filters (backend accepts integer year values)
	releasedYear?: number
	startedYear?: number
	finishedYear?: number
	includeReplayDates?: boolean
	// Exclude specific status IDs (can be multiple)
	excludeStatusIds?: number[]
	// Filter by price comparison
	isCheaperByKey?: boolean
	// Filter by favorites
	favorite?: boolean
	// Show incomplete games (Not Fulfilled, no hero, no logo, or no platform)
	showIncomplete?: boolean
	// Filter by critic provider
	criticProvider?: string
	// View name for custom views
	replayStartedFrom?: string
	replayStartedTo?: string
	replayFinishedFrom?: string
	replayFinishedTo?: string
	replayTypeId?: number
	replayGradeMin?: number
	replayGradeMax?: number
	hasReplays?: boolean
	hasSteamApp?: boolean
	fullCompletion?: boolean
	allAchievements?: boolean
	missingDuration?: 'story' | 'completion' | 'any' | 'both'
	replayMatchMode?: 'any' | 'all'
}

// Paginated response wrapper
export interface PagedResult<T> {
	data: T[]
	totalCount: number
	page: number
	pageSize: number
	totalPages: number
	hasNextPage: boolean
	hasPreviousPage: boolean
}
