import { describe, expect, it } from 'vitest'
import { createNameSearch, matchesNameSearch } from './nameSearch'

describe('shared literal Unicode search', () => {
	it.each([
		['Pokémon', 'Pokemon'],
		['POKÉMON', 'pokemon'],
		['Poke\u0301mon', 'Pokémon'],
		['METAL GEAR SOLID', 'metal gear'],
		['a.*?[]', '.*?[]'],
		['ゼルダの伝説', 'ゼルダ'],
	])('matches %s by the literal phrase %s', (name, term) => expect(matchesNameSearch(name, { includeTerms: [term] })).toBe(true))
	// The same matrix as the API's NameSearchPunctuationTests.
	it.each([
		['S.T.A.L.K.E.R. 2: Heart of Chornobyl', 'STALKER 2'],
		['STALKER 2', 's.t.a.l.k.e.r. 2'],
		['Dragon\'s Dogma 2', 'dragons dogma 2'],
		['Dragon\u2019s Dogma 2', 'dragon\'s dogma'],
		['lily\u2019s world XD', 'lilys world xd'],
		['lily\'s world XD', 'Lily\u2019s World'],
		['NieR:Automata', 'nier automata'],
		['Half-Life 2', 'half life 2'],
		['Control', '"control"'],
		['Marvel\'s Spider-Man', 'marvels spider man'],
	])('ignores punctuation: %s is found by %s', (name, term) => expect(matchesNameSearch(name, { includeTerms: [term] })).toBe(true))
	it.each([
		['S.T.A.L.K.E.R.: Shadow of Chornobyl', 'STALKER 2'],
		['Dragon\'s Dogma', 'dragons dogma 2'],
		['lily\'s world XD', 'lily world'],
		['Half-Life 2', 'halflife 2'],
		['C Saga', 'c++'],
		['Version 1.5', 'version 15'],
		['Portal \u00B7 2 friends liked it', 'portal 2'],
		['Any title', '!!!'],
	])('keeps different titles apart: %s is not found by %s', (name, term) => expect(matchesNameSearch(name, { includeTerms: [term] })).toBe(false))
	it('keeps accent and case sensitivity independent', () => {
		expect(matchesNameSearch('Pokémon', { includeTerms: ['pokemon'], accentSensitive: true })).toBe(false)
		expect(matchesNameSearch('Pokémon', { includeTerms: ['Pokemon'], caseSensitive: true })).toBe(true)
		expect(matchesNameSearch('Pokémon', { includeTerms: ['pokemon'], caseSensitive: true })).toBe(false)
	})
	it('combines inclusions with any/all, while any exclusion wins', () => {
		const rule = createNameSearch({ includeTerms: ['metal gear', 'solid'], matchMode: 'all', excludeTerms: ['survive'] })
		expect(matchesNameSearch('Metal Gear Solid', rule)).toBe(true)
		expect(matchesNameSearch('Metal Gear Survive Solid', rule)).toBe(false)
		expect(matchesNameSearch('Metal Gear', rule)).toBe(false)
		expect(matchesNameSearch('Metal Gear', { ...rule, matchMode: 'any' })).toBe(true)
		expect(matchesNameSearch('Anything', { includeTerms: [] })).toBe(true)
		expect(matchesNameSearch('Pokémon Blue', { includeTerms: ['Pokemon'], matchType: 'exact' })).toBe(false)
	})
})
