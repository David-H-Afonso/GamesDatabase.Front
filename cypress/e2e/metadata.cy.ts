import { API, LIBRARY, firstGame, games, paged } from '../support/fixtures'

const artworkProxyPath = (value: string) => `/api/artwork-images/proxy?url=${encodeURIComponent(value)}`

const preview = {
	overwrite: false,
	token: 'fixture-review-not-authentication',
	matches: [],
	notices: ['durationUnavailable'],
	fields: [
		{ field: 'developer', value: 'Verified studio', current: null, source: 'steam', url: 'https://store.steampowered.com/app/100/' },
		{ field: 'released', value: '2024-02-29', current: null, source: 'steam', url: 'https://store.steampowered.com/app/100/' },
	],
}
const openLookup = (path = LIBRARY) => {
	cy.visit(path)
	cy.wait('@getGames')
	cy.get('.game-cover-view__options-trigger').first().focus().should('have.css', 'pointer-events', 'auto').click()
	cy.contains('button', /^Fill information automatically$/).click()
	cy.get('dialog.gdb-metadata-sheet[open]').should('be.visible')
}
describe('Reviewed automatic information', () => {
	beforeEach(() => {
		cy.login('Admin')
		cy.mockApiRoutes()
	})
	it('Cards and both Row modes expose the same explicit review without opening a detail', () => {
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.get('.game-filters-chips__view-toggle button').eq(0).click()
		cy.get('.gdb-card-tools > button').first().focus().should('be.visible').click()
		cy.contains('button', /^Fill information automatically$/).click()
		cy.get('dialog.gdb-metadata-sheet').should('be.visible')
		cy.get('dialog.gdb-metadata-sheet')
			.contains('button', /^Cancel$/)
			.click()
		cy.get('.game-filters-chips__view-toggle button').eq(1).click()
		for (let mode = 0; mode < 2; mode++) {
			cy.get('.gdb-row-tools button[aria-haspopup]').first().click()
			cy.contains('button', /^Fill information automatically$/).click()
			cy.get('dialog.gdb-metadata-sheet').should('be.visible')
			cy.get('dialog.gdb-game-sheet').should('not.exist')
			cy.get('dialog.gdb-metadata-sheet')
				.contains('button', /^Cancel$/)
				.click()
			if (!mode) cy.findByRole('button', { name: 'More columns' }).click()
		}
	})
	it('Cancel in the initial overwrite question makes no lookup or save', () => {
		let lookups = 0,
			saves = 0
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			lookups++
			request.reply(preview)
		})
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			saves++
			request.reply({ game: firstGame, appliedFields: [] })
		})
		openLookup()
		cy.findByRole('radio', { name: 'Fill empty fields' }).should('be.checked')
		cy.get('dialog.gdb-metadata-sheet')
			.contains('button', /^Cancel$/)
			.click()
		cy.then(() => {
			expect(lookups).to.equal(0)
			expect(saves).to.equal(0)
		})
	})
	it('explicit lookup shows provenance and applies only the checked sparse fields', () => {
		let current = firstGame
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			expect(request.body).to.deep.equal({ overwrite: false, includeArtwork: true, includeDurations: true, includeCritic: true, reviewVersion: 2, artworkProvider: 'steamgriddb' })
			request.reply(preview)
		}).as('lookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['developer'] })
			current = { ...firstGame, developer: 'Verified studio' }
			request.reply({ game: current, appliedFields: ['developer'] })
		}).as('applyMetadata')
		cy.intercept('GET', `${API}/games/1`, (request) => request.reply(current))
		openLookup()
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@lookup')
		cy.contains('.gdb-metadata-field', 'Verified studio').should('be.visible')
		cy.contains('.gdb-metadata-field', 'Release date').find('input[type="checkbox"]').uncheck()
		cy.contains('button', /^Save selected fields$/).click()
		cy.wait('@applyMetadata')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
	})
	it('discloses exact source hours and saves only the explicitly reviewed duration', () => {
		const durationFields = [
			{ field: 'story', value: 24, current: null, source: 'dekudeals', url: 'https://www.dekudeals.com/items/hades', sourceHours: 23.5 },
			{ field: 'completion', value: 96, current: null, source: 'dekudeals', url: 'https://www.dekudeals.com/items/hades', sourceHours: 95.5 },
		]
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			expect(request.body).to.deep.equal({ overwrite: false, includeArtwork: true, includeDurations: true, includeCritic: true, reviewVersion: 2, artworkProvider: 'steamgriddb' })
			request.reply({ ...preview, notices: [], fields: [...preview.fields, ...durationFields] })
		}).as('durationLookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['story'] })
			request.reply({ game: { ...firstGame, story: 24 }, appliedFields: ['story'] })
		}).as('durationApply')
		openLookup()
		cy.findByRole('checkbox', { name: 'Include story and completionist estimates' }).should('be.checked')
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@durationLookup')
		cy.get('dialog.gdb-metadata-sheet .gdb-metadata-field > label input').uncheck()
		cy.contains('.gdb-metadata-field', 'Main story')
			.scrollIntoView()
			.should('contain.text', '23.5 h')
			.and('contain.text', 'proposed 24 h is rounded')
			.find('input[type="checkbox"]')
			.check()
		cy.contains('.gdb-metadata-field', 'Completionist').should('contain.text', '95.5 h').find('input[type="checkbox"]').should('not.be.checked')
		cy.contains('button', /^Save selected fields$/).click()
		cy.wait('@durationApply')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
	})
	it('overwrite is explicit and an unavailable source never clears fields', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			expect(request.body.overwrite).to.equal(true)
			request.reply({ ...preview, overwrite: true, token: null, fields: [], notices: ['noChanges', 'durationUnavailable'] })
		}).as('lookup')
		openLookup()
		cy.findByRole('radio', { name: 'Replace existing fields' }).check()
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@lookup')
		cy.contains('button', /^Save selected fields$/).should('be.disabled')
		cy.get('dialog.gdb-metadata-sheet').should('contain.text', 'Existing estimates are left unchanged')
	})
	it('a stale game rejects Apply and retains the review instead of overwriting', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, preview).as('lookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, { statusCode: 409, body: { code: 'metadataConflict' } }).as('staleApply')
		openLookup()
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@lookup')
		cy.contains('button', /^Save selected fields$/).click()
		cy.wait('@staleApply')
		cy.get('dialog.gdb-metadata-sheet').should('contain.text', 'game changed after this lookup')
		cy.contains('button', /^Save selected fields$/).should('be.disabled')
	})
	it('reviews a fresh critic provider with its public source and keeps opt-out groups unchecked in the request', () => {
		const fields = [
			{
				field: 'critic',
				current: 89,
				currentCriticProvider: 'Metacritic',
				value: 91,
				criticProvider: 'OpenCritic',
				criticScope: 'listed-platform',
				criticUrl: 'https://opencritic.com/game/100/public-fixture',
				source: 'dekudeals',
				url: 'https://www.dekudeals.com/items/public-fixture',
			},
		]
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			expect(request.body).to.deep.equal({ overwrite: true, includeArtwork: false, includeDurations: false, includeCritic: true, reviewVersion: 2 })
			request.reply({ ...preview, overwrite: true, reviewVersion: 2, fields, notices: [] })
		}).as('criticLookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['critic'] })
			request.reply({ game: { ...firstGame, critic: 91, criticProvider: 'OpenCritic' }, appliedFields: ['critic'], unchangedFields: [] })
		}).as('criticApply')
		openLookup()
		cy.findByRole('radio', { name: 'Replace existing fields' }).check()
		cy.findByRole('checkbox', { name: 'Include artwork' }).uncheck()
		cy.findByRole('checkbox', { name: 'Include story and completionist estimates' }).uncheck()
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@criticLookup')
		cy.get('.gdb-metadata-field').should('contain.text', '89 /100 · Metacritic').and('contain.text', '91 /100 · OpenCritic').and('contain.text', 'platform may differ')
		cy.findByRole('link', { name: 'View OpenCritic' }).should('have.attr', 'href', fields[0].criticUrl).and('have.attr', 'rel', 'noopener noreferrer')
		cy.contains('button', /^Save selected fields$/).click()
		cy.wait('@criticApply')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
	})
	it('distinguishes a same-named remake by year/platform and previews three keyless artwork roles without saving', () => {
		const name = 'The Legend of Zelda: Ocarina of Time'
		cy.viewport(390, 844)
		cy.fixture('games.json').then((result) => {
			const data = result.data.map((game: { id: number }) => (game.id === 1 ? { ...game, name, released: null, platformId: null, platformName: null, steamAppId: null } : game))
			cy.intercept('GET', /\/api\/games(\?.*)?$/, { ...result, data }).as('getGames')
			cy.intercept('GET', `${API}/games/1`, data[0])
		})
		const matches = [
			{ source: 'wikidata', name, wikidataId: 'Q213911', releaseYear: 1998, platforms: ['Nintendo 64'], url: 'https://www.wikidata.org/wiki/Q213911' },
			{ source: 'wikidata', name, wikidataId: 'Q140140365', releaseYear: 2026, platforms: ['Nintendo Switch 2'], url: 'https://www.wikidata.org/wiki/Q140140365' },
		]
		let lookups = 0,
			saves = 0
		const fields = (['logo', 'hero', 'cover'] as const).map((field) => ({
			field,
			current: null,
			value: `/sample-artwork/amber-${field}.svg`,
			source: 'launchbox',
			url: 'https://gamesdb.launchbox-app.com/games/details/446107-the-legend-of-zelda-ocarina-of-time',
		}))
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			lookups++
			if (lookups === 1) request.reply({ ...preview, matches, token: null, fields: [], notices: ['chooseIdentity'] })
			else {
				expect(request.body.wikidataId).to.equal('Q140140365')
				request.reply({ ...preview, matches, fields, notices: [] })
			}
		}).as('editionLookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			saves++
			request.reply({ statusCode: 500 })
		})
		// Touch layouts use the detail's explicit options, not desktop hover tools.
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.get('.game-cover-view__open-art').first().click()
		cy.get('dialog.gdb-game-sheet[open]').find('button[aria-label="Game options"]').click()
		cy.contains('button', /^Fill information automatically$/).click()
		cy.get('dialog.gdb-metadata-sheet[open]').should('be.visible')
		cy.get('select[aria-label="Artwork source"]').find('option[value="steam"]').should('not.exist')
		cy.get('select[aria-label="Artwork source"]').find('option[value="steamgriddb"]').should('exist')
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@editionLookup')
		cy.findByRole('button', { name: /1998 · Nintendo 64/ }).should('be.visible')
		cy.get('.gdb-metadata-sheet .gdb-sheet__body').then((body) => expect(body[0].scrollWidth).to.be.at.most(body[0].clientWidth + 1))
		cy.screenshot('metadata-editions-mobile', { capture: 'viewport' })
		cy.findByRole('button', { name: /2026 · Nintendo Switch 2/ }).click()
		cy.wait('@editionLookup')
		cy.get('.gdb-metadata-fields .gdb-editor-artwork-preview[data-state="loaded"]').should('have.length', 3)
		cy.get('.gdb-metadata-field').should('have.length', 3)
		cy.findAllByRole('link', { name: 'Source: LaunchBox' }).should('have.length', 3)
		cy.get('.gdb-metadata-sheet .gdb-sheet__body').then((body) => expect(body[0].scrollWidth).to.be.at.most(body[0].clientWidth + 1))
		cy.screenshot('metadata-three-roles-mobile', { capture: 'viewport' })
		cy.viewport(1280, 800)
		cy.screenshot('metadata-three-roles-desktop', { capture: 'viewport' })
		cy.then(() => {
			expect(saves).to.equal(0)
			expect(lookups).to.equal(2)
		})
		cy.get('dialog.gdb-metadata-sheet')
			.contains('button', /^Cancel$/)
			.click()
	})
	it('reviews the two Steam Hero variants from the API and saves the chosen asset ID', () => {
		const linked = { ...firstGame, steamAppId: 100, hero: null }
		const url = 'https://store.steampowered.com/app/100/'
		const options = ['store', 'panorama'].map((kind) => ({
			assetId: `steam-hero-${kind}`,
			role: 'hero',
			source: 'steam',
			url,
			steamGridDbId: null,
			value: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/100/${kind}.jpg`,
			selectionToken: `fixture-steam-${kind}`,
		}))
		options.forEach((option, index) => {
			cy.intercept('GET', option.value, {
				headers: { 'content-type': 'image/svg+xml' },
				body: `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="100%" height="100%" fill="${index ? '#254f60' : '#7540a8'}"/></svg>`,
			})
		})
		cy.intercept('GET', /\/api\/games(\?.*)?$/, paged([linked, ...games.slice(1)])).as('getGames')
		cy.intercept('GET', `${API}/games/1`, linked)
		cy.intercept('POST', `${API}/games/1/metadata/preview`, {
			...preview,
			reviewVersion: 2,
			notices: [],
			fields: [{ field: 'hero', current: linked.hero, value: options[0].value, source: 'steam', url }],
			artworkOptions: { hero: options },
		}).as('steamLookup')
		let saves = 0
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			saves++
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['hero'], artworkChoices: { hero: 'steam-hero-panorama' } })
			request.reply({ game: { ...linked, hero: options[1].value }, appliedFields: ['hero'] })
		}).as('steamApply')

		openLookup()
		cy.findByRole('combobox', { name: 'Artwork source' }).should('have.value', 'steam')
		cy.get('.gdb-metadata-artwork').screenshot('artwork-settings-desktop')
		cy.viewport(390, 844)
		cy.get('.gdb-metadata-artwork')
			.scrollIntoView()
			.should(($settings) => {
				const [settings] = $settings
				expect(settings.scrollWidth).to.be.at.most(settings.clientWidth)
				expect(getComputedStyle(settings.querySelector('.gdb-metadata-artwork-roles label')!).flexDirection).to.equal('row')
			})
			.screenshot('artwork-settings-mobile')
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@steamLookup').its('request.body.artworkProvider').should('equal', 'steam')
		cy.findByRole('link', { name: 'Source: Steam' }).should('have.attr', 'href', url)
		cy.get('figure[aria-label="Store artwork"]').should('have.attr', 'data-state', 'loaded')
		cy.contains('button', /^Next$/).click()
		cy.get('figure[aria-label="Library panorama"]').should('have.attr', 'data-state', 'loaded')
		cy.get('.gdb-artwork-comparison__actions').find('.gdb-text-button').should('not.exist')
		cy.contains('button', /^Use this$/).click()
		cy.then(() => expect(saves).to.equal(0))
		cy.contains('button', /^Save selected fields$/).click()
		cy.wait('@steamApply')
	})
	it('shows compact logos with the source of each alternative in a multi-source review', () => {
		const linked = { ...firstGame, name: 'Atomic Heart', steamAppId: 668580 }
		const steam = {
			assetId: 'steam-logo-1',
			role: 'logo',
			source: 'steam',
			url: 'https://store.steampowered.com/app/668580/',
			value: 'https://shared.akamai.steamstatic.com/community_assets/images/apps/668580/example.jpg',
			selectionToken: 'signed-steam',
		}
		const community = {
			assetId: '901',
			role: 'logo',
			source: 'steamgriddb',
			url: 'https://www.steamgriddb.com/game/100',
			steamGridDbId: 100,
			value: 'https://cdn2.steamgriddb.com/icon/aaaaaaaa.ico',
			selectionToken: 'signed-community',
		}
		const wordmark = { ...community, assetId: 'wordmark-901', value: 'https://cdn2.steamgriddb.com/logo/bbbbbbbb.png', selectionToken: 'signed-wordmark' }
		const image = {
			headers: { 'content-type': 'image/svg+xml' },
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#7651a5"/></svg>',
		}
		cy.intercept('GET', steam.value, image)
		for (const { value } of [community, wordmark]) {
			cy.intercept({ method: 'GET', pathname: '/api/artwork-images/proxy', query: { url: value } }, image)
		}
		cy.intercept('GET', /\/api\/games(\?.*)?$/, paged([linked, ...games.slice(1)])).as('getGames')
		cy.intercept('GET', `${API}/games/1`, linked)
		cy.intercept('POST', `${API}/games/1/metadata/preview`, {
			...preview,
			reviewVersion: 2,
			notices: [],
			fields: [{ field: 'logo', current: null, value: community.value, source: community.source, url: community.url }],
			artworkOptions: { logo: [community, steam, wordmark] },
		}).as('multiSourceLookup')
		openLookup()
		cy.findByRole('combobox', { name: 'Artwork source' }).should(($source) => {
			expect($source[0].getBoundingClientRect().width).to.be.at.most(180)
		})
		cy.findByRole('button', { name: 'Multiple sources' }).click()
		cy.findByRole('combobox', { name: 'Artwork source' })
			.should('have.focus')
			.and(($source) => {
				expect($source[0].getBoundingClientRect().height).to.be.at.most(44)
			})
		cy.findByRole('group', { name: 'Multiple sources' }).within(() => {
			cy.findByRole('checkbox', { name: 'LaunchBox' }).uncheck()
			cy.findByRole('checkbox', { name: 'Official catalogs' }).uncheck()
		})
		cy.findByRole('button', { name: 'Include wordmarks' }).click().should('have.attr', 'aria-pressed', 'true')
		cy.get('.gdb-metadata-artwork').scrollIntoView().screenshot('compact-source-controls')
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@multiSourceLookup')
			.its('request.body')
			.should('deep.include', {
				artworkProvider: 'all',
				artworkProviders: ['steam', 'steamgriddb'],
				includeArtworkWordmarks: true,
			})
		cy.findByRole('link', { name: 'Source: SteamGridDB' }).should('have.attr', 'href', community.url)
		cy.get('[aria-label="Suggested Logo"]').should('have.attr', 'data-state', 'loaded')
		cy.contains('button', /^Next$/).click()
		cy.findByRole('link', { name: 'Source: Steam' }).should('have.attr', 'href', steam.url)
		cy.get('[aria-label="Suggested Logo"]').should('have.attr', 'data-state', 'loaded')
		cy.get('.gdb-artwork-comparison__previews .gdb-editor-artwork-preview__frame').each((frame) => {
			expect(frame[0].getBoundingClientRect().width).to.be.at.most(100)
			expect(frame[0].getBoundingClientRect().height).to.be.at.most(100)
		})
		cy.contains('button', /^Next$/).click()
		cy.get('[aria-label="Suggested wordmark"]').should('have.attr', 'data-state', 'loaded')
		cy.findByRole('link', { name: 'Source: SteamGridDB' }).should('have.attr', 'href', wordmark.url)
		cy.get('.gdb-artwork-comparison').scrollIntoView().screenshot('multi-source-logo-comparison')
	})
	it('compares and selects a SteamGridDB artwork candidate without saving during navigation or preference changes', () => {
		const origin = Cypress.config('baseUrl')
		const linked = { ...firstGame, steamAppId: 100, hero: `${origin}/sample-artwork/amber-hero.svg` }
		const sourceUrl = 'https://www.steamgriddb.com/game/900'
		const options = [
			{
				assetId: '401',
				role: 'hero',
				steamGridDbId: 900,
				value: 'https://cdn2.steamgriddb.com/hero/aaaaaaaaaaaaaaaa.png',
				source: 'steamgriddb',
				url: sourceUrl,
				width: 460,
				height: 215,
				selectionToken: 'fixture-artwork-choice-401',
			},
			{
				assetId: '402',
				role: 'hero',
				steamGridDbId: 900,
				value: 'https://cdn2.steamgriddb.com/hero/bbbbbbbbbbbbbbbb.png',
				source: 'steamgriddb',
				url: sourceUrl,
				width: 460,
				height: 215,
				selectionToken: 'fixture-artwork-choice-402',
			},
		]
		const image = {
			headers: { 'content-type': 'image/svg+xml' },
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="100%" height="100%" fill="#7540a8"/></svg>',
		}
		for (const { value } of options) {
			cy.intercept({ method: 'GET', pathname: '/api/artwork-images/proxy', query: { url: value } }, image)
		}
		cy.intercept('GET', /\/api\/games(\?.*)?$/, paged([linked, ...games.slice(1)])).as('getGames')
		cy.intercept('GET', `${API}/games/1`, linked)
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			expect(request.body).to.deep.equal({ overwrite: false, includeArtwork: true, includeDurations: true, includeCritic: true, reviewVersion: 2, artworkProvider: 'steamgriddb' })
			request.reply({
				...preview,
				reviewVersion: 2,
				fields: [{ field: 'hero', current: linked.hero, value: options[0].value, source: 'steamgriddb', url: sourceUrl }],
				artworkOptions: { hero: options },
				matches: [{ source: 'steamgriddb', steamGridDbId: 900, name: linked.name, url: sourceUrl }],
				notices: [],
			})
		}).as('artworkLookup')
		let saves = 0,
			preferences = 0
		cy.intercept('PUT', `${API}/games/1/metadata/artwork-preferences`, (request) => {
			preferences++
			expect(request.body).to.deep.equal({ token: options[1].selectionToken, dismissed: preferences === 1 })
			request.reply({ dismissed: request.body.dismissed })
		}).as('artworkPreference')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			saves++
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['hero'], artworkChoices: { hero: options[1].assetId } })
			request.reply({ game: { ...linked, hero: options[1].value }, appliedFields: ['hero'], unchangedFields: [] })
		}).as('artworkApply')

		openLookup()
		cy.viewport(390, 844)
		cy.get('select[aria-label="Artwork source"]').find('option[value="steam"]').should('exist')
		cy.get('select[aria-label="Artwork source"]').select('steamgriddb')
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@artworkLookup')
		cy.get('[aria-label="Compare Hero alternatives"]').should('be.visible').and('contain.text', 'Candidate 1 of 2')
		cy.get('[aria-label="Suggested Hero"] img').should('have.attr', 'src').and('include', artworkProxyPath(options[0].value))
		cy.get('[aria-label="Suggested Hero"] img').should(($image) => expect(($image[0] as HTMLImageElement).naturalWidth).to.equal(460))
		cy.screenshot('metadata-sgdb-mobile', { capture: 'viewport' })
		cy.contains('button', /^Next$/).click()
		cy.get('[aria-label="Suggested Hero"] img').should('have.attr', 'src').and('include', artworkProxyPath(options[1].value))
		cy.screenshot('metadata-sgdb-mobile-next', { capture: 'viewport' })
		cy.contains('button', /^Use this$/).click()
		cy.contains('button', /^Previous$/).click()
		cy.get('.gdb-artwork-comparison__selected').should('contain.text', 'Selected to save — Hero')
		cy.contains('button', /^Next$/).click()
		cy.get('.gdb-artwork-comparison__actions button').last().click()
		cy.wait('@artworkPreference')
		cy.get('.gdb-metadata-field input[type="checkbox"]').should('not.be.checked')
		cy.get('.gdb-artwork-comparison__selected').should('not.exist')
		cy.get('.gdb-artwork-comparison__undo button').click()
		cy.wait('@artworkPreference')
		cy.get('[aria-label="Suggested Hero"] img').should('have.attr', 'src').and('include', artworkProxyPath(options[1].value))
		cy.then(() => {
			expect(preferences).to.equal(2)
			expect(saves).to.equal(0)
		})
		cy.contains('button', /^Use this$/).click()
		cy.contains('button', /^Save selected fields$/).click()
		cy.wait('@artworkApply')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')

		cy.viewport(1280, 720)
		cy.on('window:before:load', (win) => {
			win.localStorage.setItem('theme', 'light')
		})
		openLookup('/#/library?visualTheme=light')
		cy.viewport(1440, 900)
		cy.get('html').should('have.attr', 'data-theme', 'light')
		cy.get('select[aria-label="Artwork source"]').select('steamgriddb')
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@artworkLookup')
		cy.get('[aria-label="Compare Hero alternatives"]').should('be.visible')
		cy.get('.gdb-metadata-sheet .gdb-sheet__body').then((body) => expect(body[0].scrollWidth).to.be.at.most(body[0].clientWidth + 1))
		cy.window().then((win) => {
			expect(win.innerWidth).to.equal(1440)
			expect(win.innerHeight).to.equal(900)
			expect(win.document.documentElement.scrollWidth).to.be.at.most(win.innerWidth)
		})
		cy.screenshot('metadata-sgdb-desktop-light', { capture: 'viewport' })
		cy.get('dialog.gdb-metadata-sheet')
			.contains('button', /^Cancel$/)
			.click()
	})
	it('shows provider failures rather than hiding them as an empty search', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, { ...preview, token: null, fields: [], notices: ['wikidataUnavailable', 'artworkSourceUnavailable'] }).as(
			'providerFailure'
		)
		openLookup()
		cy.contains('button', /^Look up information$/).click()
		cy.wait('@providerFailure')
		cy.get('dialog.gdb-metadata-sheet').should('contain.text', 'Wikidata could not be checked').and('contain.text', 'The selected artwork source could not be checked')
		cy.contains('button', /^Save selected fields$/).should('be.disabled')
	})
})
