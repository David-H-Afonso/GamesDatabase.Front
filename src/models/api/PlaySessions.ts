import type { Game } from './Game'

export interface PlaySessionRecord {
	source: string
	startUtc: string
	endUtc: string | null
	seconds: number
}

export interface PlaySession {
	startUtc: string
	endUtc: string | null
	seconds: number
	records: PlaySessionRecord[]
}

export interface GamePlaySessions {
	totalSeconds: number
	sessions: PlaySession[]
}

export interface CollectionPlaySessions {
	totalSeconds: number
	playedDays: number
	sessionCount: number
	longest: { gameId: number; gameName: string; startUtc: string; seconds: number } | null
	firstMonth: string | null
	days: { day: string; seconds: number; games: { gameId: number; seconds: number }[] }[]
	games: { game: Game; seconds: number; sessions: number }[]
}
