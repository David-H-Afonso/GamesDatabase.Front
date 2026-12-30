import { environment } from '@/environments'
import { customFetch } from '@/utils/customFetch'
import type { Game } from '@/models/api/Game'

export const getRandomGame = (signal?: AbortSignal, gameIds?: number[]) =>
	customFetch<Game>(environment.apiRoutes.collection.randomGame, gameIds ? { method: 'POST', body: { gameIds }, signal } : { signal })
