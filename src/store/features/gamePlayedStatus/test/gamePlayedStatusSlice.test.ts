import { describe, it, expect, beforeEach } from 'vitest'
import gamePlayedStatusReducer from '../gamePlayedStatusSlice'
import { fetchPlayedStatuses, fetchActivePlayedStatuses, createPlayedStatus, updatePlayedStatus, deletePlayedStatus } from '../thunk'
import { createGamePlayedStatus, resetIdCounter } from '@/test/factories'

function makePagedResult(items = [createGamePlayedStatus()]) {
	return { data: items, page: 1, pageSize: 50, totalCount: items.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
}

const initialState = gamePlayedStatusReducer(undefined, { type: '@@INIT' })

describe('gamePlayedStatusSlice — initial state', () => {
	it('starts with empty lists', () => {
		expect(initialState.playedStatuses).toEqual([])
		expect(initialState.activePlayedStatuses).toEqual([])
		expect(initialState.loading).toBe(false)
		expect(initialState.error).toBeNull()
	})
})

describe('gamePlayedStatusSlice — extraReducers', () => {
	beforeEach(() => resetIdCounter())

	it('fetchPlayedStatuses.pending sets loading=true', () => {
		expect(gamePlayedStatusReducer(initialState, fetchPlayedStatuses.pending('', {})).loading).toBe(true)
	})

	it('fetchPlayedStatuses.fulfilled populates playedStatuses', () => {
		const items = [createGamePlayedStatus({ id: 1 }), createGamePlayedStatus({ id: 2 })]
		const next = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.fulfilled(makePagedResult(items), '', {}))
		expect(next.playedStatuses).toHaveLength(2)
		expect(next.loading).toBe(false)
	})

	it('fetchPlayedStatuses.rejected sets error', () => {
		const next = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.rejected(null, '', {}, 'err'))
		expect(next.error).toBe('err')
	})

	it('fetchActivePlayedStatuses.fulfilled populates activePlayedStatuses', () => {
		const items = [createGamePlayedStatus({ id: 3, isActive: true })]
		const next = gamePlayedStatusReducer(initialState, fetchActivePlayedStatuses.fulfilled(items, '', undefined))
		expect(next.activePlayedStatuses).toHaveLength(1)
	})

	it('createPlayedStatus.fulfilled adds status', () => {
		const p = createGamePlayedStatus({ id: 10 })
		const next = gamePlayedStatusReducer(initialState, createPlayedStatus.fulfilled(p, '', { name: p.name, isActive: true, color: p.color }))
		expect(next.playedStatuses).toHaveLength(1)
	})

	it('updatePlayedStatus.fulfilled updates status in list', () => {
		const original = createGamePlayedStatus({ id: 1, name: 'Old' })
		const state = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.fulfilled(makePagedResult([original]), '', {}))
		const updated = createGamePlayedStatus({ id: 1, name: 'New' })
		const next = gamePlayedStatusReducer(state, updatePlayedStatus.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'New', isActive: true } }))
		expect(next.playedStatuses[0].name).toBe('New')
	})

	it('deletePlayedStatus.fulfilled removes status', () => {
		const p = createGamePlayedStatus({ id: 7 })
		const state = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.fulfilled(makePagedResult([p]), '', {}))
		const next = gamePlayedStatusReducer(state, deletePlayedStatus.fulfilled(7, '', 7))
		expect(next.playedStatuses.find((x) => x.id === 7)).toBeUndefined()
	})

	it('fetchActivePlayedStatuses.pending sets loading=true', () => {
		const next = gamePlayedStatusReducer(initialState, fetchActivePlayedStatuses.pending('', undefined))
		expect(next.loading).toBe(true)
	})

	it('fetchActivePlayedStatuses.rejected sets error', () => {
		const next = gamePlayedStatusReducer(initialState, fetchActivePlayedStatuses.rejected(null, '', undefined, 'active error'))
		expect(next.error).toBe('active error')
		expect(next.loading).toBe(false)
	})

	it('createPlayedStatus.pending sets loading=true', () => {
		const next = gamePlayedStatusReducer(initialState, createPlayedStatus.pending('', { name: 'X', isActive: true, color: '#FFF' }))
		expect(next.loading).toBe(true)
	})

	it('createPlayedStatus.rejected sets error', () => {
		const next = gamePlayedStatusReducer(initialState, createPlayedStatus.rejected(null, '', { name: 'X', isActive: true, color: '#FFF' }, 'create error'))
		expect(next.error).toBe('create error')
	})

	it('updatePlayedStatus.pending sets loading=true', () => {
		const next = gamePlayedStatusReducer(initialState, updatePlayedStatus.pending('', { id: 1, data: { id: 1, name: 'X', isActive: true } }))
		expect(next.loading).toBe(true)
	})

	it('updatePlayedStatus.rejected sets error', () => {
		const next = gamePlayedStatusReducer(initialState, updatePlayedStatus.rejected(null, '', { id: 1, data: { id: 1, name: 'X', isActive: true } }, 'update error'))
		expect(next.error).toBe('update error')
	})

	it('deletePlayedStatus.pending sets loading=true', () => {
		const next = gamePlayedStatusReducer(initialState, deletePlayedStatus.pending('', 1))
		expect(next.loading).toBe(true)
	})

	it('deletePlayedStatus.rejected sets error', () => {
		const next = gamePlayedStatusReducer(initialState, deletePlayedStatus.rejected(null, '', 1, 'delete error'))
		expect(next.error).toBe('delete error')
	})
})

describe('gamePlayedStatusSlice — updatePlayedStatusThunk.fulfilled branches', () => {
	beforeEach(() => resetIdCounter())

	it('adds to active list when item becomes active', () => {
		const original = createGamePlayedStatus({ id: 1, isActive: false })
		let state = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.fulfilled(makePagedResult([original]), '', {}))
		const updated = { ...original, isActive: true }
		state = gamePlayedStatusReducer(state, updatePlayedStatus.fulfilled(updated, '', { id: 1, data: { id: 1, name: original.name, isActive: true } }))
		expect(state.activePlayedStatuses).toHaveLength(1)
	})

	it('removes from active list when deactivated', () => {
		const original = createGamePlayedStatus({ id: 1, isActive: true })
		let state = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.fulfilled(makePagedResult([original]), '', {}))
		state = gamePlayedStatusReducer(state, fetchActivePlayedStatuses.fulfilled([original], '', undefined))
		const updated = { ...original, isActive: false }
		state = gamePlayedStatusReducer(state, updatePlayedStatus.fulfilled(updated, '', { id: 1, data: { id: 1, name: original.name, isActive: false } }))
		expect(state.activePlayedStatuses).toHaveLength(0)
	})

	it('updates existing active item in place', () => {
		const original = createGamePlayedStatus({ id: 1, name: 'Old', isActive: true })
		let state = gamePlayedStatusReducer(initialState, fetchPlayedStatuses.fulfilled(makePagedResult([original]), '', {}))
		state = gamePlayedStatusReducer(state, fetchActivePlayedStatuses.fulfilled([original], '', undefined))
		const updated = { ...original, name: 'New', isActive: true }
		state = gamePlayedStatusReducer(state, updatePlayedStatus.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'New', isActive: true } }))
		expect(state.activePlayedStatuses).toHaveLength(1)
		expect(state.activePlayedStatuses[0].name).toBe('New')
	})

	it('createPlayedStatus.fulfilled adds inactive item only to main list', () => {
		const p = createGamePlayedStatus({ id: 10, isActive: false })
		const next = gamePlayedStatusReducer(initialState, createPlayedStatus.fulfilled(p, '', { name: p.name, isActive: false, color: p.color }))
		expect(next.playedStatuses).toHaveLength(1)
		expect(next.activePlayedStatuses).toHaveLength(0)
	})

	it('createPlayedStatus.fulfilled adds active item to both lists', () => {
		const p = createGamePlayedStatus({ id: 10, isActive: true })
		const next = gamePlayedStatusReducer(initialState, createPlayedStatus.fulfilled(p, '', { name: p.name, isActive: true, color: p.color }))
		expect(next.playedStatuses).toHaveLength(1)
		expect(next.activePlayedStatuses).toHaveLength(1)
	})
})
