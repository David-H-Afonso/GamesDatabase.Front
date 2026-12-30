import { describe, it, expect, beforeEach } from 'vitest'
import gamePlayWithReducer from '../gamePlayWithSlice'
import type { GamePlayWithState } from '@/models/store/GamePlayWithState'
import { fetchPlayWithOptions, fetchActivePlayWithOptions, createPlayWith, updatePlayWith, deletePlayWith } from '../thunk'
import { createGamePlayWith, resetIdCounter } from '@/test/factories'

function makePagedResult(items = [createGamePlayWith()]) {
	return { data: items, page: 1, pageSize: 50, totalCount: items.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
}

const initialState = gamePlayWithReducer(undefined, { type: '@@INIT' }) as GamePlayWithState

describe('gamePlayWithSlice — initial state', () => {
	it('starts with empty lists', () => {
		expect(initialState.playWithOptions).toEqual([])
		expect(initialState.activePlayWithOptions).toEqual([])
		expect(initialState.loading).toBe(false)
		expect(initialState.error).toBeNull()
	})
})

describe('gamePlayWithSlice — extraReducers', () => {
	beforeEach(() => resetIdCounter())

	it('fetchPlayWithOptions.pending sets loading=true', () => {
		expect(gamePlayWithReducer(initialState, fetchPlayWithOptions.pending('', {})).loading).toBe(true)
	})

	it('fetchPlayWithOptions.fulfilled populates playWithOptions', () => {
		const items = [createGamePlayWith({ id: 1 }), createGamePlayWith({ id: 2 })]
		const next = gamePlayWithReducer(initialState, fetchPlayWithOptions.fulfilled(makePagedResult(items), '', {}))
		expect(next.playWithOptions).toHaveLength(2)
		expect(next.loading).toBe(false)
	})

	it('fetchPlayWithOptions.rejected sets error', () => {
		const next = gamePlayWithReducer(initialState, fetchPlayWithOptions.rejected(null, '', {}, 'err'))
		expect(next.error).toBe('err')
	})

	it('fetchActivePlayWithOptions.fulfilled populates activePlayWithOptions', () => {
		const items = [createGamePlayWith({ id: 3, isActive: true })]
		const next = gamePlayWithReducer(initialState, fetchActivePlayWithOptions.fulfilled(items, '', undefined))
		expect(next.activePlayWithOptions).toHaveLength(1)
	})

	it('createPlayWith.fulfilled adds option', () => {
		const p = createGamePlayWith({ id: 10 })
		const next = gamePlayWithReducer(initialState, createPlayWith.fulfilled(p, '', { name: p.name, isActive: true, color: p.color }))
		expect(next.playWithOptions).toHaveLength(1)
	})

	it('updatePlayWith.fulfilled updates option in list', () => {
		const original = createGamePlayWith({ id: 1, name: 'Old' })
		const state = gamePlayWithReducer(initialState, fetchPlayWithOptions.fulfilled(makePagedResult([original]), '', {}))
		const updated = createGamePlayWith({ id: 1, name: 'New' })
		const next = gamePlayWithReducer(state, updatePlayWith.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'New', isActive: true } }))
		expect(next.playWithOptions[0].name).toBe('New')
	})

	it('deletePlayWith.fulfilled removes option', () => {
		const p = createGamePlayWith({ id: 7 })
		const state = gamePlayWithReducer(initialState, fetchPlayWithOptions.fulfilled(makePagedResult([p]), '', {}))
		const next = gamePlayWithReducer(state, deletePlayWith.fulfilled(7, '', 7))
		expect(next.playWithOptions.find((x) => x.id === 7)).toBeUndefined()
	})

	it('fetchActivePlayWithOptions.pending sets loading=true', () => {
		const next = gamePlayWithReducer(initialState, fetchActivePlayWithOptions.pending('', undefined))
		expect(next.loading).toBe(true)
	})

	it('fetchActivePlayWithOptions.rejected sets error', () => {
		const next = gamePlayWithReducer(initialState, fetchActivePlayWithOptions.rejected(null, '', undefined, 'active error'))
		expect(next.error).toBe('active error')
		expect(next.loading).toBe(false)
	})

	it('createPlayWith.pending sets loading=true', () => {
		const next = gamePlayWithReducer(initialState, createPlayWith.pending('', { name: 'X', isActive: true, color: '#FFF' }))
		expect(next.loading).toBe(true)
	})

	it('createPlayWith.rejected sets error', () => {
		const next = gamePlayWithReducer(initialState, createPlayWith.rejected(null, '', { name: 'X', isActive: true, color: '#FFF' }, 'create error'))
		expect(next.error).toBe('create error')
	})

	it('createPlayWith.fulfilled adds active option to both lists', () => {
		const p = createGamePlayWith({ id: 10, isActive: true })
		const next = gamePlayWithReducer(initialState, createPlayWith.fulfilled(p, '', { name: p.name, isActive: true, color: p.color }))
		expect(next.playWithOptions).toHaveLength(1)
		expect(next.activePlayWithOptions).toHaveLength(1)
	})

	it('updatePlayWith.pending sets loading=true', () => {
		const next = gamePlayWithReducer(initialState, updatePlayWith.pending('', { id: 1, data: { id: 1, name: 'X', isActive: true } }))
		expect(next.loading).toBe(true)
	})

	it('updatePlayWith.rejected sets error', () => {
		const next = gamePlayWithReducer(initialState, updatePlayWith.rejected(null, '', { id: 1, data: { id: 1, name: 'X', isActive: true } }, 'update error'))
		expect(next.error).toBe('update error')
	})

	it('deletePla yWith.pending sets loading=true', () => {
		const next = gamePlayWithReducer(initialState, deletePlayWith.pending('', 1))
		expect(next.loading).toBe(true)
	})

	it('deletePlayWith.rejected sets error', () => {
		const next = gamePlayWithReducer(initialState, deletePlayWith.rejected(null, '', 1, 'delete error'))
		expect(next.error).toBe('delete error')
	})
})

describe('gamePlayWithSlice — updatePlayWithThunk.fulfilled branches', () => {
	beforeEach(() => resetIdCounter())

	it('adds to active list when item becomes active', () => {
		const original = createGamePlayWith({ id: 1, isActive: false })
		let state = gamePlayWithReducer(initialState, fetchPlayWithOptions.fulfilled(makePagedResult([original]), '', {}))
		const updated = { ...original, isActive: true }
		state = gamePlayWithReducer(state, updatePlayWith.fulfilled(updated, '', { id: 1, data: { id: 1, name: original.name, isActive: true } }))
		expect(state.activePlayWithOptions).toHaveLength(1)
	})

	it('removes from active list when deactivated', () => {
		const original = createGamePlayWith({ id: 1, isActive: true })
		let state = gamePlayWithReducer(initialState, fetchPlayWithOptions.fulfilled(makePagedResult([original]), '', {}))
		state = gamePlayWithReducer(state, fetchActivePlayWithOptions.fulfilled([original], '', undefined))
		const updated = { ...original, isActive: false }
		state = gamePlayWithReducer(state, updatePlayWith.fulfilled(updated, '', { id: 1, data: { id: 1, name: original.name, isActive: false } }))
		expect(state.activePlayWithOptions).toHaveLength(0)
	})

	it('updates existing active item in place', () => {
		const original = createGamePlayWith({ id: 1, name: 'Old', isActive: true })
		let state = gamePlayWithReducer(initialState, fetchPlayWithOptions.fulfilled(makePagedResult([original]), '', {}))
		state = gamePlayWithReducer(state, fetchActivePlayWithOptions.fulfilled([original], '', undefined))
		const updated = { ...original, name: 'New', isActive: true }
		state = gamePlayWithReducer(state, updatePlayWith.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'New', isActive: true } }))
		expect(state.activePlayWithOptions).toHaveLength(1)
		expect(state.activePlayWithOptions[0].name).toBe('New')
	})
})
