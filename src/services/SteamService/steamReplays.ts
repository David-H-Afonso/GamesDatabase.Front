import { environment } from '@/environments'
import { customFetch } from '@/utils/customFetch/customFetch'

export interface SteamReplayGame {
	appId: number
	name?: string | null
	headerImageUrl?: string | null
	seconds: number
	sessions: number
	isNew: boolean
	isDemo: boolean
}

/** Shares are hundredths of a percent, as Steam gives them; releases are whole percents. */
export interface SteamReplaySummary {
	seconds: number
	sessions: number
	newGames: number
	demos: number
	achievements: number
	rareAchievements: number
	gamesWithAchievements: number
	longestStreakDays: number
	streakStart?: string | null
	shares: Record<'deck' | 'controller' | 'linux' | 'windows' | 'mac' | 'vr', number>
	average?: { games: number; achievements: number; streakDays: number } | null
	releases?: { new: number; recent: number; classic: number; recentYears: number } | null
	months: { month: number; seconds: number; sessions: number; games: Record<number, number> }[]
	games: SteamReplayGame[]
}

export interface SteamReplayYear {
	year: number
	fetchedAt: string
	replay: SteamReplaySummary
	/** The GDB game of each AppID that is in the library. */
	gameIds: Record<number, number>
}

export interface SteamReplayImportResult {
	year: number
	status: 'saved' | 'notShared' | 'blocked' | 'failed'
}

export const getSteamReplays = (signal?: AbortSignal) => customFetch<SteamReplayYear[]>(environment.apiRoutes.steam.replays, { signal })

/** Steam is asked for one year after another, and then for the name and art of every game. */
export const importSteamReplays = () => customFetch<SteamReplayImportResult[]>(environment.apiRoutes.steam.importReplays, { method: 'POST', timeout: 180000 })
