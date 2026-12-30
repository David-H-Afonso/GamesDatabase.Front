import { useCallback } from 'react'
import {
	fetchStatuses,
	fetchActiveStatuses,
	createStatus as createStatusThunk,
	updateStatus as updateStatusThunk,
	deleteStatus as deleteStatusThunk,
	fetchSpecialStatuses,
	reassignSpecialStatuses,
} from '@/store/features/gameStatus/thunk'
import type { GameStatusCreateDto, GameStatusUpdateDto } from '@/models/api/GameStatus'
import type { QueryParameters } from '@/models/api/Game'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { dispatchAndUnwrapAsync } from '@/utils'

/**
 * Custom hook for managing game status state and operations
 */
export const useGameStatus = () => {
	const dispatch = useAppDispatch()

	// State selectors (clear local names)
	const statusList = useAppSelector((state) => state.gameStatus.statuses)
	const activeStatusList = useAppSelector((state) => state.gameStatus.activeStatuses)
	const specialStatusList = useAppSelector((state) => state.gameStatus.specialStatuses)
	const isLoading = useAppSelector((state) => state.gameStatus.loading)
	const errorState = useAppSelector((state) => state.gameStatus.error)
	const paginationState = useAppSelector((state) => state.gameStatus.pagination)

	// Load full list (with optional query params)
	const fetchStatusList = useCallback(
		async (params?: QueryParameters) => {
			try {
				return await dispatchAndUnwrapAsync(dispatch, fetchStatuses(params ?? {}))
			} catch {
				return undefined
			}
		},
		[dispatch]
	)

	type ActiveStatusList = typeof activeStatusList
	const fetchActiveStatusList = useCallback(async (): Promise<ActiveStatusList | undefined> => {
		try {
			return (await dispatchAndUnwrapAsync(dispatch, fetchActiveStatuses())) as ActiveStatusList
		} catch {
			return undefined
		}
	}, [dispatch])

	// Fetch special statuses
	type SpecialStatusList = typeof specialStatusList
	const fetchSpecialStatusList = useCallback(async (): Promise<SpecialStatusList | undefined> => {
		try {
			return (await dispatchAndUnwrapAsync(dispatch, fetchSpecialStatuses())) as SpecialStatusList
		} catch {
			return undefined
		}
	}, [dispatch])

	const createNewStatus = useCallback(
		async (payload: GameStatusCreateDto) => {
			const created = (await dispatchAndUnwrapAsync(dispatch, createStatusThunk(payload))) as any
			if ((created as any).isActive) await fetchActiveStatusList()
			return created
		},
		[dispatch, fetchActiveStatusList]
	)

	const updateExistingStatus = useCallback(
		async (id: number, payload: GameStatusUpdateDto) => {
			const updated = (await dispatchAndUnwrapAsync(dispatch, updateStatusThunk({ id, statusData: payload }))) as any
			// refresh list and active statuses
			await dispatchAndUnwrapAsync(dispatch, fetchStatuses({})).catch(() => undefined)
			await fetchActiveStatusList()
			return updated
		},
		[dispatch, fetchActiveStatusList]
	)

	// Delete by id
	const deleteById = useCallback(
		async (id: number) => {
			await dispatchAndUnwrapAsync(dispatch, deleteStatusThunk(id))
			return true
		},
		[dispatch]
	)

	// Reassign special statuses (wraps thunk)
	const reassignSpecial = useCallback(
		async (payload: { newDefaultStatusId: number; statusType: string }) => {
			await dispatchAndUnwrapAsync(dispatch, reassignSpecialStatuses(payload))
			return true
		},
		[dispatch]
	)

	return {
		statuses: statusList,
		activeStatuses: activeStatusList,
		specialStatuses: specialStatusList,
		loading: isLoading,
		error: errorState,
		pagination: paginationState,

		fetchActiveStatusList,
		fetchSpecialStatusList,

		loadStatuses: fetchStatusList,
		createStatus: createNewStatus,
		updateStatus: updateExistingStatus,
		deleteStatus: deleteById,
		reassignSpecial,
	}
}
