import { afterEach, describe, expect, it } from 'vitest'
import { adoptLegacyAddress, pathFromLegacyHash } from './legacyHash'

describe('old addresses with #', () => {
	afterEach(() => window.history.replaceState(null, '', '/'))

	it.each([
		['#/library', '/library'],
		['#/', '/'],
		['#/statistics?tab=replay', '/statistics?tab=replay'],
		['#/steam-callback?code=abc', '/steam-callback?code=abc'],
	])('%s opens %s', (hash, path) => expect(pathFromLegacyHash(hash)).toBe(path))

	it.each(['', '#top', '#//other.test/library', '#/\\other.test'])('leaves %j alone', (hash) => expect(pathFromLegacyHash(hash)).toBeNull())

	it('replaces the address, so Back does not return to the old one', () => {
		window.history.replaceState(null, '', '/#/playlists/8?view=list')
		const entries = window.history.length
		adoptLegacyAddress()
		expect(window.location.pathname + window.location.search + window.location.hash).toBe('/playlists/8?view=list')
		expect(window.history.length).toBe(entries)
	})
})
