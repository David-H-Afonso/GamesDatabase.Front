import i18n from 'i18next'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { formatToLocaleDate } from './dateFormat'

describe('formatToLocaleDate', () => {
	it('returns formatted date string for a valid ISO date', () => {
		const result = formatToLocaleDate('2025-06-15T00:00:00Z')
		// The formatted string depends on locale, but it must contain "2025"
		expect(result).toContain('2025')
		expect(result).not.toBe('N/A')
		expect(result).not.toBe('Invalid Date')
	})

	it('returns an empty string for undefined', () => {
		expect(formatToLocaleDate()).toBe('')
	})

	it('returns an empty string for empty string', () => {
		expect(formatToLocaleDate('')).toBe('')
	})

	it('does not throw for an invalid date string', () => {
		// new Date('not-a-date').toLocaleDateString() returns 'Invalid Date' in most environments
		const result = formatToLocaleDate('not-a-date')
		expect(typeof result).toBe('string')
	})
})

describe('date language', () => {
	afterEach(() => vi.restoreAllMocks())

	it('follows the language of the app, not the browser', () => {
		const spy = vi.spyOn(Date.prototype, 'toLocaleDateString')
		vi.spyOn(i18n, 'language', 'get').mockReturnValue('es')
		formatToLocaleDate('2025-06-15T12:00:00Z')
		expect(spy).toHaveBeenCalledWith('es')
	})
})
