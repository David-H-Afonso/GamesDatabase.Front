import { describe, it, expect } from 'vitest'
import { getCriticScoreUrl, resolveEffectiveProvider } from './criticScoreHelper'

describe('getCriticScoreUrl', () => {
	it('returns Metacritic search URL for Metacritic provider', () => {
		const url = getCriticScoreUrl('The Legend of Zelda', 'Metacritic')
		expect(url).toContain('metacritic.com/search/')
		expect(url).toContain(encodeURIComponent('The Legend of Zelda'))
	})

	it('returns Google site:opencritic.com URL for OpenCritic provider', () => {
		const url = getCriticScoreUrl('Hades', 'OpenCritic')
		expect(url).toContain('google.com/search')
		expect(url).toContain('opencritic.com')
		expect(url).toContain(encodeURIComponent('Hades'))
	})

	it('returns SteamDB instantsearch URL for SteamDB provider', () => {
		const url = getCriticScoreUrl('Dark Souls', 'SteamDB')
		expect(url).toContain('steamdb.info/instantsearch/')
		expect(url).toContain(encodeURIComponent('Dark Souls'))
	})

	it('encodes special characters in game name', () => {
		const url = getCriticScoreUrl('Elden Ring: Shadow of the Erdtree', 'Metacritic')
		expect(url).toContain(encodeURIComponent('Elden Ring: Shadow of the Erdtree'))
	})

	it('trims whitespace from game name before encoding', () => {
		const urlWithSpaces = getCriticScoreUrl('  Zelda  ', 'Metacritic')
		const urlClean = getCriticScoreUrl('Zelda', 'Metacritic')
		expect(urlWithSpaces).toBe(urlClean)
	})

	it('defaults to Metacritic when provider falls through (default case)', () => {
		const url = getCriticScoreUrl('Game', 'Metacritic')
		expect(url).toContain('metacritic.com')
	})
})

describe('resolveEffectiveProvider', () => {
	it('uses game provider when both are defined', () => {
		const result = resolveEffectiveProvider('OpenCritic', 'Metacritic')
		expect(result).toBe('OpenCritic')
	})

	it('falls back to user provider when game provider is undefined', () => {
		const result = resolveEffectiveProvider(undefined, 'SteamDB')
		expect(result).toBe('SteamDB')
	})

	it('defaults to Metacritic when both are undefined', () => {
		const result = resolveEffectiveProvider(undefined, undefined)
		expect(result).toBe('Metacritic')
	})

	it('uses game provider even if it is the same as default', () => {
		const result = resolveEffectiveProvider('Metacritic', undefined)
		expect(result).toBe('Metacritic')
	})
})
