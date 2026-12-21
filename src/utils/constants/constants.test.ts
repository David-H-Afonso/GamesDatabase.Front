import { describe, it, expect } from 'vitest'
import { DEFAULT_PAGE_SIZE, GALLERY_PAGE_SIZE } from './constants'

describe('constants', () => {
	it('DEFAULT_PAGE_SIZE is 50', () => {
		expect(DEFAULT_PAGE_SIZE).toBe(50)
	})

	it('gallery default fills the same four- and seven-column grids as 28', () => {
		expect(GALLERY_PAGE_SIZE).toBe(56)
		expect(GALLERY_PAGE_SIZE % 4).toBe(0)
		expect(GALLERY_PAGE_SIZE % 7).toBe(0)
	})

	it('DEFAULT_PAGE_SIZE is a number', () => {
		expect(typeof DEFAULT_PAGE_SIZE).toBe('number')
	})
})
