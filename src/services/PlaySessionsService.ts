import { environment } from '@/environments'
import type { CollectionPlaySessions, GamePlaySessions } from '@/models/api/PlaySessions'
import { customFetch } from '@/utils/customFetch'

export const getGamePlaySessions = (id: number, signal: AbortSignal) =>
	customFetch<GamePlaySessions>(environment.apiRoutes.games.playSessions(id), { baseURL: environment.baseUrl, signal })

export const getCollectionPlaySessions = (year: number, month: number, timeZone: string, signal: AbortSignal) =>
	customFetch<CollectionPlaySessions>(environment.apiRoutes.collection.playSessions, { baseURL: environment.baseUrl, params: { year, month, timeZone }, signal })
