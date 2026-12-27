import type { Game } from './Game'
import type { NameSearch } from './NameSearch'

export interface PlaylistItem {
	id: number
	gameId: number
	position: number
	game: Game
}

export interface PlaylistSummary {
	groupId?: number | null
	maxLength?: number | null
	id: number
	name: string
	description?: string
	heroUrl?: string
	coverUrl?: string
	logoUrl?: string
	heroUrlOverride?: string
	coverUrlOverride?: string
	logoUrlOverride?: string
	isAutomatic: boolean
	isSample?: boolean
	rules?: PlaylistRules
	sortOrder: number
	pinned?: boolean
	lastOpenedAt?: string | null
	gameCount: number
	updatedAt: string
}

export interface PlaylistGroup {
	id: number
	name: string
	sortOrder: number
	color?: string | null
}

export interface Playlist extends PlaylistSummary {
	createdAt: string
	items: PlaylistItem[]
}

export interface PlaylistCreateDto {
	maxLength?: number | null
	name: string
	description?: string
	heroUrl?: string
	coverUrl?: string
	logoUrl?: string
	isAutomatic?: boolean
	rules?: PlaylistRules
}

export type PlaylistUpdateDto = Partial<PlaylistCreateDto>

export interface PlaylistConditions {
	nameSearch?: NameSearch | null
	search?: string
	statusIds: number[]
	platformIds: number[]
	playedStatusIds: number[]
	excludedStatusIds?: number[]
	playWithIds?: number[]
	favorite?: boolean
	playingNow?: boolean
	upcomingReleases?: boolean
	releaseTimeZone?: string | null
	gotyYear?: number | null
	playedYear?: number | null
	releaseYear?: number | null
	hasGrade?: boolean
	minGrade?: number
	maxGrade?: number
	minCritic?: number
	maxCritic?: number
	minScore?: number
	maxScore?: number
	/** Hours. */
	minStory?: number
	maxStory?: number
	minCompletion?: number
	maxCompletion?: number
	minHours?: number
	maxHours?: number
	/** Inclusive yyyy-MM-dd dates. */
	startedFrom?: string
	startedTo?: string
	finishedFrom?: string
	finishedTo?: string
	addedFrom?: string
	addedTo?: string
	hasReview?: boolean
	hasReplays?: boolean
	hasAllArtwork?: boolean
	releasedFromYear?: number
	releasedToYear?: number
	hasSteam?: boolean
	fullCompletion?: boolean
	allAchievements?: boolean
}

export interface PlaylistRules extends PlaylistConditions {
	/** A game enters when it meets the conditions above or any of these sets. */
	anyOf?: PlaylistConditions[]
	sortBy:
		| 'Position'
		| 'Name'
		| 'Grade'
		| 'EffectiveGrade'
		| 'EffectivePlayedDate'
		| 'Critic'
		| 'Metacritic'
		| 'Steam'
		| 'Score'
		| 'Released'
		| 'Story'
		| 'Completion'
		| 'Playtime'
		| 'Added'
		| 'Updated'
	sortDescending: boolean
	limit?: number
	orderedGameIds: number[]
	statusPriorityIds?: number[]
	groupByStatus?: boolean
	excludedGameIds?: number[]
	/** Added by hand: they belong to the list even when they do not meet its conditions. */
	includedGameIds?: number[]
}

export interface PlaylistPreview {
	totalMatches: number
	returnedCount: number
	games: Game[]
}

export interface PlaylistTransfer {
	maxLength?: number | null
	format: 'games-database-playlist'
	version: 1
	name: string
	description?: string
	heroUrl?: string
	coverUrl?: string
	logoUrl?: string
	games: Array<{ gameId?: number; name?: string }>
}

export interface PlaylistFit {
	matches: boolean
	/** Taken off the list by hand. */
	excluded: boolean
	/** Statuses that would make the game meet the rules. */
	statusIds: number[]
	/** The fields that the game does not meet, for each set of conditions. */
	unmet: string[][]
}
