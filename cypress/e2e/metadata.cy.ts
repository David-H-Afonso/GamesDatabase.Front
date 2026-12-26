import { API, LIBRARY, firstGame, games, paged } from '../support/fixtures'

const steamUrl = 'https://store.steampowered.com/app/100/'
const steam = { source: 'steam', name: firstGame.name, url: steamUrl, steamAppId: 100, releaseYear: 2024, platforms: ['PC'] }
const match = { name: firstGame.name, releaseYear: 2024, platforms: ['PC'], selected: true, sources: [steam] }
const lookup = { reviewVersion: 2, unified: true, overwrite: true, includeArtwork: true, includeDurations: true, includeCritic: true, artworkProvider: 'all' }
const preview = {
	overwrite: true,
	reviewVersion: 2,
	token: 'fixture-review-not-authentication',
	matches: [],
	candidates: [match],
	notices: [] as string[],
	fields: [
		{ field: 'developer', value: 'Verified studio', current: null, source: 'steam', url: steamUrl },
		{ field: 'released', value: '2024-02-29', current: '2020-01-01', source: 'steam', url: steamUrl },
	],
}
const image = (color: string, width = 460, height = 215) => ({
	headers: { 'content-type': 'image/svg+xml' },
	body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${color}"/></svg>`,
})
const fits = () => cy.get('.gdb-metadata-sheet .gdb-sheet__body').then((body) => expect(body[0].scrollWidth).to.be.at.most(body[0].clientWidth + 1))
const openLookup = (path = LIBRARY) => {
	cy.visit(path)
	cy.wait('@getGames')
	cy.get('.game-cover-view__options-trigger').first().focus().should('have.css', 'pointer-events', 'auto').click()
	cy.contains('button', /^Fill information automatically$/).click()
	cy.get('dialog.gdb-metadata-sheet[open]').should('be.visible')
}
const save = (count: number) => cy.findByRole('button', { name: count === 1 ? 'Save 1 field' : `Save ${count} fields` })

describe('Reviewed automatic information', () => {
	beforeEach(() => {
		cy.login('Admin')
		cy.mockApiRoutes()
	})
	it('Cards and both Row modes expose the same explicit review without opening a detail', () => {
		cy.intercept('POST', `${API}/games/*/metadata/preview`, preview)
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
	it('looks up on opening, preselects what is missing and saves only the checked fields', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			expect(request.body).to.deep.equal({ ...lookup, includeArtwork: request.body.includeArtwork })
			request.reply(preview)
		}).as('lookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['developer'] })
			request.reply({ game: { ...firstGame, developer: 'Verified studio' }, appliedFields: ['developer'] })
		}).as('apply')
		openLookup()
		cy.wait('@lookup').its('request.body.includeArtwork').should('equal', false)
		cy.wait('@lookup').its('request.body.includeArtwork').should('equal', true)
		cy.findByRole('checkbox', { name: /Developer.*Verified studio/ }).should('be.checked')
		cy.findByRole('checkbox', { name: /Release date/ }).should('not.be.checked')
		save(1).click()
		cy.wait('@apply')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
	})
	it('shows the facts while the images are still loading, without moving the choices', () => {
		const cover = `${Cypress.config('baseUrl')}/sample-artwork/amber-cover.svg`
		const option = {
			assetId: '7',
			role: 'cover',
			steamGridDbId: 900,
			value: 'https://cdn2.steamgriddb.com/grid/aaaaaaaaaaaaaaaa.png',
			source: 'steamgriddb',
			url: 'https://www.steamgriddb.com/game/900',
			width: 600,
			height: 900,
			selectionToken: 'fixture-7',
		}
		cy.intercept({ method: 'GET', pathname: '/api/artwork-images/proxy', query: { url: option.value } }, image('#254f60', 600, 900))
		let release: () => void = () => undefined
		const held = new Promise<void>((resolve) => (release = resolve))
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			if (!request.body.includeArtwork) return request.reply(preview)
			return held.then(() =>
				request.reply({
					...preview,
					fields: [...preview.fields, { field: 'cover', current: cover, value: option.value, source: 'steamgriddb', url: option.url }],
					artworkOptions: { cover: [option] },
				})
			)
		}).as('lookup')
		openLookup()
		cy.contains('[role="status"]', 'Looking for images').scrollIntoView().should('be.visible')
		cy.findByRole('checkbox', { name: /Release date/ }).check()
		save(2).should('be.enabled')
		fits()
		cy.screenshot('metadata-images-loading', { capture: 'viewport' })
		cy.then(() => release())
		cy.findByRole('radio', { name: /option 1 of 1/ }).should('exist')
		cy.contains('Looking for images').should('not.exist')
		cy.findByRole('checkbox', { name: /Release date/ }).should('be.checked')
		// The game had no cover, so the first one found is preselected.
		save(3).should('be.enabled')
	})
	it('replaces what is already filled in one step, also on a phone', () => {
		cy.viewport(390, 844)
		cy.intercept('POST', `${API}/games/1/metadata/preview`, preview).as('lookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['developer', 'released'] })
			request.reply({ game: { ...firstGame, developer: 'Verified studio', released: '2024-02-29' }, appliedFields: ['developer', 'released'] })
		}).as('apply')
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.get('.game-cover-view__open-art').first().click()
		cy.get('dialog.gdb-game-sheet[open]').find('button[aria-label="Game options"]').click()
		cy.contains('button', /^Fill information automatically$/).click()
		cy.wait('@lookup')
		cy.wait('@lookup')
		save(1).should('be.enabled')
		cy.findByRole('radio', { name: 'Replace too' }).check()
		cy.findByRole('checkbox', { name: /Release date/ }).should('be.checked')
		fits()
		cy.get('.gdb-metadata-mode').scrollIntoView()
		cy.screenshot('metadata-replace-mobile', { capture: 'viewport' })
		save(2).click()
		cy.wait('@apply')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
	})
	it('Cancel writes nothing', () => {
		let saves = 0
		cy.intercept('POST', `${API}/games/1/metadata/preview`, preview).as('lookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, () => {
			saves++
		})
		openLookup()
		cy.wait('@lookup')
		cy.get('dialog.gdb-metadata-sheet')
			.contains('button', /^Cancel$/)
			.click()
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
		cy.then(() => expect(saves).to.equal(0))
	})
	it('a stale game keeps the review open and offers to refresh it', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, preview).as('lookup')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, { statusCode: 409, body: { code: 'metadataConflict' } }).as('staleApply')
		openLookup()
		cy.wait('@lookup')
		cy.wait('@lookup')
		cy.contains('Looking for images').should('not.exist')
		save(1).click()
		cy.wait('@staleApply')
		cy.get('dialog.gdb-metadata-sheet [role="alert"]').should('contain.text', 'changed while you were reviewing')
		cy.findByRole('button', { name: 'Refresh review' }).click()
		cy.wait('@lookup').its('request.body.refresh').should('equal', true)
		save(1).should('be.enabled')
	})
	it('chooses between same-named games once for every source, also on a phone', () => {
		const name = 'The Legend of Zelda: Ocarina of Time'
		const wiki = (id: string, year: number, platform: string) => ({
			name,
			releaseYear: year,
			platforms: [platform],
			selected: false,
			sources: [{ source: 'wikidata', name, wikidataId: id, releaseYear: year, platforms: [platform], url: `https://www.wikidata.org/wiki/${id}` }],
		})
		const candidates = [wiki('Q213911', 1998, 'Nintendo 64'), wiki('Q140140365', 2026, 'Nintendo Switch 2')]
		cy.viewport(390, 844)
		cy.intercept('POST', `${API}/games/1/metadata/preview`, (request) => {
			if (!request.body.wikidataId) request.reply({ ...preview, candidates, token: null, fields: [], notices: ['chooseIdentity'] })
			else {
				expect(request.body).to.deep.equal({ ...lookup, includeArtwork: request.body.includeArtwork, searchName: name, wikidataId: 'Q140140365' })
				request.reply({ ...preview, candidates: [{ ...candidates[1], selected: true }, candidates[0]] })
			}
		}).as('editionLookup')
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		// Touch layouts use the detail's explicit options, not desktop hover tools.
		cy.get('.game-cover-view__open-art').first().click()
		cy.get('dialog.gdb-game-sheet[open]').find('button[aria-label="Game options"]').click()
		cy.contains('button', /^Fill information automatically$/).click()
		cy.wait('@editionLookup')
		cy.findByRole('button', { name: /1998 · Nintendo 64/ }).should('be.visible')
		cy.findByRole('button', { name: 'Nothing selected' }).should('be.disabled')
		fits()
		cy.screenshot('metadata-choose-game-mobile', { capture: 'viewport' })
		cy.findByRole('button', { name: /2026 · Nintendo Switch 2/ }).click()
		cy.wait('@editionLookup')
		cy.findByRole('region', { name: 'Game found' }).should('contain.text', '2026 · Nintendo Switch 2')
		cy.findByRole('button', { name: 'Not this one' }).should('have.focus')
		fits()
		cy.screenshot('metadata-review-mobile', { capture: 'viewport' })
	})
	it('searches another title without renaming the game', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, preview).as('lookup')
		openLookup()
		cy.wait('@lookup')
		cy.wait('@lookup')
		cy.findByRole('button', { name: 'Not this one' }).click()
		cy.findByRole('searchbox', { name: /Search with another title/ })
			.clear()
			.type('Another title{enter}')
		cy.wait('@lookup')
			.its('request.body')
			.should('deep.equal', { ...lookup, includeArtwork: false, searchName: 'Another title' })
	})
	it('compares every image at once, remembers hidden ones and saves the chosen asset', () => {
		const linked = { ...firstGame, steamAppId: 100, hero: `${Cypress.config('baseUrl')}/sample-artwork/amber-hero.svg` }
		const option = (assetId: string, value: string) => ({
			assetId,
			role: 'hero',
			steamGridDbId: 900,
			value,
			source: 'steamgriddb',
			url: 'https://www.steamgriddb.com/game/900',
			width: 460,
			height: 215,
			selectionToken: `fixture-${assetId}`,
		})
		const options = [option('401', 'https://cdn2.steamgriddb.com/hero/aaaaaaaaaaaaaaaa.png'), option('402', 'https://cdn2.steamgriddb.com/hero/bbbbbbbbbbbbbbbb.png')]
		options.forEach(({ value }, index) => cy.intercept({ method: 'GET', pathname: '/api/artwork-images/proxy', query: { url: value } }, image(index ? '#254f60' : '#7540a8')))
		cy.intercept('GET', /\/api\/games(\?.*)?$/, paged([linked, ...games.slice(1)])).as('getGames')
		cy.intercept('GET', `${API}/games/1`, linked)
		cy.intercept('POST', `${API}/games/1/metadata/preview`, {
			...preview,
			fields: [{ field: 'hero', current: linked.hero, value: options[0].value, source: 'steamgriddb', url: options[0].url }],
			artworkOptions: { hero: options },
		}).as('lookup')
		cy.intercept('PUT', `${API}/games/1/metadata/artwork-preferences`, (request) => request.reply({ dismissed: request.body.dismissed })).as('preference')
		cy.intercept('POST', `${API}/games/1/metadata/apply`, (request) => {
			expect(request.body).to.deep.equal({ token: preview.token, fields: ['hero'], artworkChoices: { hero: '402' } })
			request.reply({ game: { ...linked, hero: options[1].value }, appliedFields: ['hero'], unchangedFields: [] })
		}).as('apply')
		openLookup()
		cy.wait('@lookup')
		cy.findByRole('radio', { name: /Current Hero/ }).should('be.checked')
		cy.findByRole('button', { name: 'Nothing selected' }).should('be.disabled')
		cy.findByRole('radio', { name: /option 2 of 2/ })
			.closest('label')
			.click()
		cy.findByRole('radio', { name: /option 2 of 2/ }).should('be.checked')
		cy.findByRole('link', { name: 'View on SteamGridDB' }).should('have.attr', 'href', options[1].url)
		cy.screenshot('metadata-images-desktop', { capture: 'viewport' })
		cy.findByRole('button', { name: /show again/ }).click()
		cy.wait('@preference').its('request.body').should('deep.equal', { token: 'fixture-402', dismissed: true })
		cy.findByRole('radio', { name: /Current Hero/ }).should('be.checked')
		cy.findByRole('button', { name: 'Undo' }).click()
		cy.wait('@preference').its('request.body').should('deep.equal', { token: 'fixture-402', dismissed: false })
		cy.findByRole('radio', { name: /option 2 of 2/ }).should('be.checked')
		save(1).click()
		cy.wait('@apply')
		cy.get('dialog.gdb-metadata-sheet').should('not.exist')
	})
	it('says which source failed and what is still missing', () => {
		cy.intercept('POST', `${API}/games/1/metadata/preview`, {
			...preview,
			token: null,
			fields: [],
			candidates: [],
			notices: ['wikidataUnavailable', 'artworkSourceUnavailable'],
		}).as('failure')
		openLookup()
		cy.wait('@failure')
		cy.get('dialog.gdb-metadata-sheet').should('contain.text', 'Wikidata and SteamGridDB / LaunchBox').and('contain.text', 'This title was not found')
		cy.findByRole('button', { name: 'Nothing selected' }).should('be.disabled')
	})
})
