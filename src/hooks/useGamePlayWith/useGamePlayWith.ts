import { useCallback } from 'react'
import {
	fetchPlayWithOptions,
	fetchActivePlayWithOptions,
	createPlayWith as createPlayWithThunk,
	updatePlayWith as updatePlayWithThunk,
	deletePlayWith as deletePlayWithThunk,
} from '@/store/features/gamePlayWith/thunk'
import type { GamePlayWithCreateDto, GamePlayWithUpdateDto } from '@/models/api/GamePlayWith'
import type { QueryParameters } from '@/models/api/Game'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { dispatchAndUnwrapAsync } from '@/utils'

// Selectors list everyone: the API would otherwise page the catalog at ten.
const EVERY_OPTION = { pageSize: 200 }

/**
 * Custom hook for managing game play with state and operations
 */
export const useGamePlayWith = () => {
	const dispatch = useAppDispatch()

	// Selectors with clear local names
	const options = useAppSelector((state) => state.gamePlayWith.playWithOptions)
	const activeOptions = useAppSelector((state) => state.gamePlayWith.activePlayWithOptions)
	const isLoading = useAppSelector((state) => state.gamePlayWith.loading)
	const errorState = useAppSelector((state) => state.gamePlayWith.error)
	const paginationState = useAppSelector((state) => state.gamePlayWith.pagination)

	// Fetch list with optional query params
	const fetchOptions = useCallback(
		async (params?: QueryParameters) => {
			try {
				return await dispatchAndUnwrapAsync(dispatch, fetchPlayWithOptions(params ?? EVERY_OPTION))
			} catch {
				return undefined
			}
		},
		[dispatch]
	)

	// Fetch only active options
	const fetchActiveOptions = useCallback(async () => {
		try {
			return await dispatchAndUnwrapAsync(dispatch, fetchActivePlayWithOptions())
		} catch {
			return undefined
		}
	}, [dispatch])

	const createOption = useCallback(
		async (payload: GamePlayWithCreateDto) => {
			const created = (await dispatchAndUnwrapAsync(dispatch, createPlayWithThunk(payload))) as any
			if ((created as any).isActive) await fetchActiveOptions()
			return created
		},
		[dispatch, fetchActiveOptions]
	)

	const updateOption = useCallback(
		async (id: number, payload: GamePlayWithUpdateDto) => {
			const updated = (await dispatchAndUnwrapAsync(dispatch, updatePlayWithThunk({ id, data: payload }))) as any
			await dispatchAndUnwrapAsync(dispatch, fetchPlayWithOptions(EVERY_OPTION)).catch(() => undefined)
			await fetchActiveOptions()
			return updated
		},
		[dispatch, fetchActiveOptions]
	)

	// Delete option by id
	const deleteOption = useCallback(
		async (id: number) => {
			await dispatchAndUnwrapAsync(dispatch, deletePlayWithThunk(id))
			return true
		},
		[dispatch]
	)

	return {
		loading: isLoading,
		error: errorState,
		pagination: paginationState,

		fetchOptions,
		fetchActiveOptions,

		playWiths: options,
		activePlayWiths: activeOptions,
		loadPlayWiths: fetchOptions,
		createPlayWith: createOption,
		updatePlayWith: updateOption,
		deletePlayWith: deleteOption,
	}
}
