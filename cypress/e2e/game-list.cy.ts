import { API, LIBRARY, games, paged } from '../support/fixtures'

describe('Library list journeys', () => {
	beforeEach(() => {
		cy.login('Admin')
		cy.mockApiRoutes()
	})
	it('Library loads its real-shaped game fixtures', () => {
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.get('.gdb-library-results .game-card').should('have.length', 3)
		cy.contains('.gdb-library-results', 'Dark Souls').should('be.visible')
		cy.contains('.gdb-library-results', 'Hollow Knight').should('be.visible')
	})
	it('pagination next and previous preserve the requested pages', () => {
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => {
			const page = Number(new URL(request.url).searchParams.get('page') ?? 1)
			request.reply(paged([games[page - 1]], { page, pageSize: 1, totalCount: 2, totalPages: 2, hasNextPage: page === 1, hasPreviousPage: page === 2 }))
		}).as('gamesPage')
		cy.visit(LIBRARY)
		cy.wait('@gamesPage')
		cy.contains('.gdb-library-results', 'Dark Souls').should('be.visible')
		cy.get('.pagination-btn').last().click()
		cy.wait('@gamesPage').its('request.url').should('include', 'page=2')
		cy.contains('.gdb-library-results', 'Hollow Knight').should('be.visible')
		cy.get('.pagination-btn').first().click()
		cy.wait('@gamesPage').its('request.url').should('include', 'page=1')
		cy.contains('.gdb-library-results', 'Dark Souls').should('be.visible')
	})
	it('literal debounced search filters and clears the Library', () => {
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => {
			const params = new URL(request.url).searchParams,
				terms = params.get('nameSearchJson') ? JSON.parse(params.get('nameSearchJson')!).includeTerms : []
			const search = terms[0] ?? params.get('search') ?? ''
			request.reply(paged(games.filter((game) => game.name.toLowerCase().includes(search.toLowerCase()))))
		}).as('gamesSearch')
		cy.visit(LIBRARY)
		cy.wait('@gamesSearch')
		cy.get('#search-input').type('Dark')
		cy.wait('@gamesSearch')
		cy.get('.gdb-library-results .game-card').should('have.length', 1)
		cy.contains('.gdb-library-results', 'Hollow Knight').should('not.exist')
		cy.get('#search-input').clear()
		cy.wait('@gamesSearch')
		cy.get('.gdb-library-results .game-card').should('have.length', 3)
	})
	it('keeps loading cards in their columns and lets a stalled search be retried', () => {
		const query = 'restory'
		let attempts = 0
		cy.viewport(1273, 911)
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => {
			const search = new URL(request.url).searchParams.get('nameSearchJson')
			if (!search?.includes(query)) {
				request.alias = 'initialGames'
				request.reply(paged(games))
				return
			}
			const data = paged([{ ...games[0], name: 'Restory fixture' }])
			if (++attempts === 1) request.reply({ body: data, delay: 60_000 })
			else {
				request.alias = 'retriedSearch'
				request.reply(data)
			}
		})
		cy.visit(LIBRARY, { onBeforeLoad: (win) => win.localStorage.setItem('cardStyle', 'card') })
		cy.wait('@initialGames')
		cy.get('.gdb-library-results .game-card').should('have.length', games.length)
		cy.clock(Date.now(), ['setTimeout', 'clearTimeout'])
		cy.get('#search-input').type(query, { delay: 0 })
		cy.tick(500)
		cy.get('.gdb-library-results .gc-skeleton--card').should((cards) => {
			expect(cards.length).to.be.greaterThan(1)
			const first = cards[0].getBoundingClientRect(),
				second = cards[1].getBoundingClientRect()
			expect(first.right).to.be.lessThan(second.left)
		})
		cy.tick(15_001)
		cy.get('.gdb-library-error').should('be.visible')
		cy.get('.gdb-library-results .gc-skeleton').should('not.exist')
		cy.get('.gdb-library-error')
			.contains('button', /^Try again$/)
			.click()
		cy.wait('@retriedSearch')
		cy.get('.gdb-library-results .game-card').should('have.length', 1).and('contain.text', 'Restory fixture')
		cy.get('.gdb-library-error').should('not.exist')
	})
	it('sorting requests the selected real sort field', () => {
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => {
			if (new URL(request.url).searchParams.get('sortBy') === 'grade') request.alias = 'gradeSort'
			request.reply(paged(games))
		})
		cy.visit(LIBRARY)
		cy.get('#sort-select').select('grade')
		cy.wait('@gradeSort').its('request.url').should('include', 'sortBy=grade')
	})
	it('mobile sort replaces the game count with a working direction control', () => {
		cy.viewport(390, 844)
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => {
			const params = new URL(request.url).searchParams
			const sortBy = params.get('sortBy'),
				descending = params.get('sortDescending') === 'true',
				searching = params.has('nameSearchJson')
			request.alias = searching ? 'filteredGames' : sortBy === 'grade' ? (descending ? 'gradeDescending' : 'gradeAscending') : 'libraryInitial'
			const data = searching
				? [games[2]]
				: sortBy === 'grade'
					? [...games].sort((a, b) => (descending ? Number(b.grade) - Number(a.grade) : Number(a.grade) - Number(b.grade)))
					: games
			request.reply(paged(data))
		})
		cy.visit(LIBRARY)
		cy.wait('@libraryInitial')
		cy.screenshot('mobile-sort-default-after', { capture: 'viewport' })
		cy.get('#sort-select').select('grade')
		cy.wait('@gradeAscending').its('request.url').should('include', 'sortBy=grade')
		cy.get('.gdb-phone-sort-direction .game-filters-chips__sort-direction').should('be.visible').and('have.attr', 'aria-pressed', 'false')
		cy.get('.gdb-phone-count').should('not.exist')
		cy.get('.gdb-library-results .game-card h3 button').first().should('contain.text', 'Celeste')
		cy.get('.gdb-phone-sort-direction .game-filters-chips__sort-direction').click()
		cy.wait('@gradeDescending').its('request.url').should('include', 'sortDescending=true')
		cy.get('.gdb-phone-sort-direction .game-filters-chips__sort-direction').should('have.attr', 'aria-pressed', 'true')
		cy.get('.gdb-library-results .game-card h3 button').first().should('contain.text', 'Dark Souls')
		cy.get('.gdb-phone-sort-direction .game-filters-chips__sort-direction').blur()
		cy.screenshot('mobile-sort-after', { capture: 'viewport' })
		cy.get('#search-input').type('Celeste', { delay: 0 })
		cy.wait('@filteredGames')
		cy.get('.gdb-count').should('contain.text', '1 of 3 games')
		cy.get('#search-input').blur()
		cy.screenshot('mobile-filter-count-after', { capture: 'viewport' })
	})
	it('Covers, Cards and Row remain independently selectable', () => {
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.get('.game-filters-chips__view-btn').first().click()
		cy.get('.home-component-games-card').should('exist')
		cy.get('.game-filters-chips__view-btn').eq(1).click()
		cy.get('.home-component-games-row').should('exist')
		cy.get('.game-filters-chips__view-btn').eq(2).click()
		cy.get('.game-cover-view').should('have.length', 3)
	})
	it('Cards use manual platform time before Steam lifetime time', () => {
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.get('.game-filters-chips__view-btn').first().click()
		cy.contains('.game-card-view-container', 'Dark Souls').within(() => {
			cy.get('.gdb-card-times').invoke('text').should('match', /3\s*h/)
			cy.get('.gdb-card-times').should('not.contain.text', '10')
			cy.get('.gdb-card-times>span').first().should('have.attr', 'title', 'Manual time')
		})
	})
	it('an empty result is explicit, not a mock catalogue', () => {
		cy.intercept('GET', /\/api\/games(\?.*)?$/, paged([])).as('emptyGames')
		cy.visit(LIBRARY)
		cy.wait('@emptyGames')
		cy.get('.home-component__no-games').should('be.visible')
	})
})
