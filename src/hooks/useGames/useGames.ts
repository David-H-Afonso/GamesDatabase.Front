import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import {
	selectGames,
	selectGamesLoading,
	selectGamesError,
	selectGamesPagination,
	selectGamesFilters,
	selectLastAppliedFilters,
	fetchGames,
	fetchGameById,
	createGame,
	updateGame,
	updateGameStatus,
	deleteGame,
	bulkUpdateGames,
} from '@/store/features/games'
import type { Game, GameCreateDto, GameUpdateDto, GameQueryParameters, BulkUpdateGameDto, BulkUpdateResult } from '@/models/api/Game'
import { dispatchAndUnwrapAsync } from '@/utils'

/**
 * Custom hook for managing games state and operations
 */
export const useGames = () => {
	const dispatch = useAppDispatch()

	// State selectors (clear local names)
	const gamesList = useAppSelector(selectGames)
	const isLoading = useAppSelector(selectGamesLoading)
	const loadError = useAppSelector(selectGamesError)
	const pager = useAppSelector(selectGamesPagination)
	const appliedFilters = useAppSelector(selectGamesFilters)
	const previousFilters = useAppSelector(selectLastAppliedFilters)

	// Force a fresh fetch ignoring cache
	const refreshGames = useCallback(
		async (params: GameQueryParameters = {}, signal?: AbortSignal) => dispatchAndUnwrapAsync(dispatch, fetchGames(params, signal ? { signal } : undefined)),
		[dispatch]
	)

	// Fetch details for a single game
	const fetchGameDetails = useCallback(
		async (id: number) => {
			return dispatchAndUnwrapAsync<Game>(dispatch, fetchGameById(id))
		},
		[dispatch]
	)

	// Create / update / delete operations return the created/updated resource
	const createNewGame = useCallback(async (gameData: GameCreateDto) => dispatchAndUnwrapAsync<Game>(dispatch, createGame(gameData)), [dispatch])

	const updateGameById = useCallback(async (id: number, gameData: GameUpdateDto) => dispatchAndUnwrapAsync<Game>(dispatch, updateGame({ id, gameData })), [dispatch])

	const updateGameStatusById = useCallback(async (id: number, statusId: number) => dispatchAndUnwrapAsync<Game>(dispatch, updateGameStatus({ id, statusId })), [dispatch])

	const deleteGameById = useCallback(
		async (id: number) => {
			return dispatchAndUnwrapAsync(dispatch, deleteGame(id))
		},
		[dispatch]
	)

	const bulkUpdateGamesById = useCallback(
		async (data: BulkUpdateGameDto) => {
			return dispatchAndUnwrapAsync<BulkUpdateResult>(dispatch, bulkUpdateGames(data))
		},
		[dispatch]
	)

	return {
		games: gamesList,
		loading: isLoading,
		error: loadError,
		pagination: pager,
		filters: appliedFilters,
		lastAppliedFilters: previousFilters,

		refreshGames,
		fetchGameDetails,
		createNewGame,
		updateGameById,
		updateGameStatusById,
		deleteGameById,
		bulkUpdateGamesById,
	}
}
