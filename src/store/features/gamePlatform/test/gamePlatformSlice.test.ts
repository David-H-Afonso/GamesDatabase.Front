import { describe, it, expect, beforeEach } from 'vitest'
import gamePlatformReducer from '../gamePlatformSlice'
import type { GamePlatformState } from '@/models/store/GamePlatformState'
import { fetchPlatforms, fetchActivePlatforms, createPlatform, updatePlatform, deletePlatform } from '../thunk'
import { createGamePlatform, resetIdCounter } from '@/test/factories'

function makePagedResult(items = [createGamePlatform()]) {
	return { data: items, page: 1, pageSize: 50, totalCount: items.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
}

const initialState = gamePlatformReducer(undefined, { type: '@@INIT' }) as GamePlatformState

describe('gamePlatformSlice — initial state', () => {
	it('starts with empty lists', () => {
		expect(initialState.platforms).toEqual([])
		expect(initialState.activePlatforms).toEqual([])
		expect(initialState.loading).toBe(false)
		expect(initialState.error).toBeNull()
	})
})

describe('gamePlatformSlice — extraReducers', () => {
	beforeEach(() => resetIdCounter())

	it('fetchPlatforms.pending sets loading=true', () => {
		const action = fetchPlatforms.pending('', {})
		expect(gamePlatformReducer(initialState, action).loading).toBe(true)
	})

	it('fetchPlatforms.fulfilled populates platforms', () => {
		const items = [createGamePlatform({ id: 1 }), createGamePlatform({ id: 2 })]
		const action = fetchPlatforms.fulfilled(makePagedResult(items), '', {})
		const next = gamePlatformReducer(initialState, action)
		expect(next.platforms).toHaveLength(2)
		expect(next.loading).toBe(false)
	})

	it('fetchPlatforms.rejected sets error', () => {
		const action = fetchPlatforms.rejected(null, '', {}, 'fetch error')
		const next = gamePlatformReducer(initialState, action)
		expect(next.error).toBe('fetch error')
		expect(next.loading).toBe(false)
	})

	it('fetchActivePlatforms.fulfilled populates activePlatforms', () => {
		const items = [createGamePlatform({ id: 5, isActive: true })]
		const action = fetchActivePlatforms.fulfilled(items, '', undefined)
		expect(gamePlatformReducer(initialState, action).activePlatforms).toHaveLength(1)
	})

	it('createPlatform.fulfilled adds platform', () => {
		const p = createGamePlatform({ id: 10 })
		const action = createPlatform.fulfilled(p, '', { name: p.name, isActive: true, color: p.color })
		const next = gamePlatformReducer(initialState, action)
		expect(next.platforms).toHaveLength(1)
	})

	it('updatePlatform.fulfilled updates platform in list', () => {
		const original = createGamePlatform({ id: 1, name: 'Old' })
		const state = gamePlatformReducer(initialState, fetchPlatforms.fulfilled(makePagedResult([original]), '', {}))
		const updated = createGamePlatform({ id: 1, name: 'New' })
		const action = updatePlatform.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'New', isActive: true } })
		const next = gamePlatformReducer(state, action)
		expect(next.platforms[0].name).toBe('New')
	})

	it('deletePlatform.fulfilled removes platform', () => {
		const p = createGamePlatform({ id: 7 })
		const state = gamePlatformReducer(initialState, fetchPlatforms.fulfilled(makePagedResult([p]), '', {}))
		const action = deletePlatform.fulfilled(7, '', 7)
		const next = gamePlatformReducer(state, action)
		expect(next.platforms.find((x) => x.id === 7)).toBeUndefined()
	})

	it('fetchActivePlatforms.pending sets loading=true', () => {
		const action = fetchActivePlatforms.pending('', undefined)
		const next = gamePlatformReducer(initialState, action)
		expect(next.loading).toBe(true)
		expect(next.error).toBeNull()
	})

	it('fetchActivePlatforms.rejected sets error', () => {
		const action = fetchActivePlatforms.rejected(null, '', undefined, 'active error')
		const next = gamePlatformReducer(initialState, action)
		expect(next.error).toBe('active error')
		expect(next.loading).toBe(false)
	})

	it('createPlatform.pending sets loading=true', () => {
		const action = createPlatform.pending('', { name: 'X', isActive: true, color: '#FFF' })
		expect(gamePlatformReducer(initialState, action).loading).toBe(true)
	})

	it('createPlatform.rejected sets error', () => {
		const action = createPlatform.rejected(null, '', { name: 'X', isActive: true, color: '#FFF' }, 'create error')
		const next = gamePlatformReducer(initialState, action)
		expect(next.error).toBe('create error')
		expect(next.loading).toBe(false)
	})

	it('createPlatform.fulfilled adds active platform to both lists', () => {
		const p = createGamePlatform({ id: 10, isActive: true })
		const action = createPlatform.fulfilled(p, '', { name: p.name, isActive: true, color: p.color })
		const next = gamePlatformReducer(initialState, action)
		expect(next.platforms).toHaveLength(1)
		expect(next.activePlatforms).toHaveLength(1)
	})

	it('updatePlatform.pending sets loading=true', () => {
		const action = updatePlatform.pending('', { id: 1, data: { id: 1, name: 'X', isActive: true } })
		expect(gamePlatformReducer(initialState, action).loading).toBe(true)
	})

	it('updatePlatform.rejected sets error', () => {
		const action = updatePlatform.rejected(null, '', { id: 1, data: { id: 1, name: 'X', isActive: true } }, 'update error')
		const next = gamePlatformReducer(initialState, action)
		expect(next.error).toBe('update error')
	})

	it('updatePlatform.fulfilled moves platform to active list', () => {
		const p = createGamePlatform({ id: 1, isActive: false })
		let state = gamePlatformReducer(initialState, fetchPlatforms.fulfilled(makePagedResult([p]), '', {}))
		const updated = createGamePlatform({ id: 1, isActive: true })
		state = gamePlatformReducer(state, updatePlatform.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'X', isActive: true } }))
		expect(state.activePlatforms).toHaveLength(1)
	})

	it('updatePlatform.fulfilled removes platform from active list when deactivated', () => {
		const p = createGamePlatform({ id: 1, isActive: true })
		let state = gamePlatformReducer(initialState, fetchPlatforms.fulfilled(makePagedResult([p]), '', {}))
		state = gamePlatformReducer(state, fetchActivePlatforms.fulfilled([p], '', undefined))
		const updated = createGamePlatform({ id: 1, isActive: false })
		state = gamePlatformReducer(state, updatePlatform.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'X', isActive: false } }))
		expect(state.activePlatforms).toHaveLength(0)
	})

	it('deletePlatform.pending sets loading=true', () => {
		const action = deletePlatform.pending('', 1)
		expect(gamePlatformReducer(initialState, action).loading).toBe(true)
	})

	it('deletePlatform.rejected sets error', () => {
		const action = deletePlatform.rejected(null, '', 1, 'delete error')
		const next = gamePlatformReducer(initialState, action)
		expect(next.error).toBe('delete error')
	})
})

describe('gamePlatformSlice — updatePlatformThunk.fulfilled branches', () => {
	beforeEach(() => resetIdCounter())

	it('updates existing active item in place', () => {
		const original = createGamePlatform({ id: 1, name: 'Old', isActive: true })
		let state = gamePlatformReducer(initialState, fetchPlatforms.fulfilled(makePagedResult([original]), '', {}))
		state = gamePlatformReducer(state, fetchActivePlatforms.fulfilled([original], '', undefined))
		const updated = { ...original, name: 'New', isActive: true }
		state = gamePlatformReducer(state, updatePlatform.fulfilled(updated, '', { id: 1, data: { id: 1, name: 'New', isActive: true } }))
		expect(state.activePlatforms).toHaveLength(1)
		expect(state.activePlatforms[0].name).toBe('New')
	})
})
