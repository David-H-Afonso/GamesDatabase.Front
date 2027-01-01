import { describe, expect, it } from 'vitest'
import { metadataCriticUrl, metadataSourceUrl } from './gameMetadataLinks'

describe('public critic destinations are provider-bound, not arbitrary outbound links', () => {
	it.each([
		['Metacritic', 'https://www.metacritic.com/game/hades/'],
		['Metacritic', 'https://www.metacritic.com/game/pc/hades/'],
		['Metacritic', 'https://www.metacritic.com/game/hades/critic-reviews/?platform=nintendo-switch-2'],
		['OpenCritic', 'https://opencritic.com/game/10181/hades'],
		['SteamDB', 'https://steamdb.info/app/1145360/'],
	])('accepts a canonical %s page %s', (provider, url) => {
		expect(metadataCriticUrl(provider, url)).toBe(true)
	})
	it.each([
		['SteamDB', 'https://steamdb.info/app/0/'],
		['SteamDB', 'https://steamdb.info.evil.invalid/app/1145360/'],
		[undefined, 'https://opencritic.com/game/10181/hades'],
		['Metacritic', 'javascript:alert(1)'],
		['Metacritic', 'https://www.metacritic.com.evil.invalid/game/hades/'],
		['Metacritic', 'https://fixture:password@www.metacritic.com/game/hades/'],
		['Metacritic', 'https://www.metacritic.com/game/hades/?redirect=1'],
		['Metacritic', 'https://www.metacritic.com/game/hades/critic-reviews/?platform=pc&next=1'],
		['OpenCritic', 'https://opencritic.com/game/0/hades'],
		['OpenCritic', 'https://opencritic.com/game/10181/hades#redirect'],
		['OpenCritic', null],
		['OpenCritic', 'https://opencritic.com/game/10181/' + 'a'.repeat(601)],
	])('rejects unverified %s destination %#', (provider, url) => {
		expect(metadataCriticUrl(provider, url)).toBe(false)
	})
})

describe('artwork provenance links', () => {
	it.each([
		'https://gamesdb.launchbox-app.com/games/details/445140-marvels-wolverine',
		'https://www.steamgriddb.com/game/12345',
		'https://en.wikipedia.org/wiki/Warhammer_40%2C000%3A_Rogue_Trader_%28video_game%29',
		'https://www.nintendo.com/us/store/products/the-legend-of-zelda-ocarina-of-time-switch-2/',
	])('keeps canonical public source %s', (url) => {
		expect(metadataSourceUrl(url)).toBe(url)
	})
	it.each([
		'https://www.steamgriddb.com/api/v2/games/id/10',
		'https://www.steamgriddb.com/game/10?key=fixture',
		'https://gamesdb.launchbox-app.com.evil.invalid/games/details/10-game',
		'https://fixture:password@gamesdb.launchbox-app.com/games/details/10-game',
		'https://en.wikipedia.org/w/api.php?action=query',
		'https://en.wikipedia.org.evil.invalid/wiki/Hades',
		'javascript:alert(1)',
	])('rejects API, credential-bearing and lookalike destinations %s', (url) => {
		expect(metadataSourceUrl(url)).toBeUndefined()
	})
})
