import { API, LIBRARY, games, paged, openFilters, applyFilters } from '../support/fixtures'

describe('Favorites journeys', () => {
	beforeEach(() => {
		cy.login('Admin')
		cy.mockApiRoutes()
	})
	it('marks a game from its quick action and keeps the authoritative favorite state', () => {
		const updated = { ...games[0], favorite: true }
		let current = [...games]
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => request.reply(paged(current))).as('getGames')
		cy.intercept('PUT', `${API}/games/1`, (request) => {
			current = [updated, ...games.slice(1)]
			request.reply(updated)
		}).as('favoriteUpdate')
		cy.intercept('GET', `${API}/games/1`, (request) => request.reply(current[0]))
		cy.visit(LIBRARY)
		cy.wait('@getGames')
		cy.contains('.game-cover-view', 'Dark Souls').find('.game-cover-view__open-art').focus()
		cy.press(Cypress.Keyboard.Keys.TAB)
		cy.contains('.game-cover-view', 'Dark Souls').find('[aria-label="Mark as favorite"]').should('have.focus').and('be.visible').click()
		cy.wait('@favoriteUpdate').its('request.body').should('deep.equal', { favorite: true })
		cy.contains('.game-cover-view', 'Dark Souls').find('[aria-label="Remove from favorites"]').should('have.attr', 'aria-pressed', 'true')
	})
	it('applies the favorites criterion from the cancellable form', () => {
		cy.intercept('GET', /\/api\/games(\?.*)?$/, (request) => {
			const favorite = new URL(request.url).searchParams.get('favorite') === 'true'
			if (favorite) request.alias = 'favoritesOnly'
			request.reply(paged(favorite ? games.filter((game) => game.favorite) : games))
		})
		cy.visit(LIBRARY)
		openFilters()
		cy.findByLabelText('Only my favorites').check()
		applyFilters()
		cy.wait('@favoritesOnly')
		cy.get('.gdb-library-results .game-card').should('have.length', 1).and('contain.text', 'Hollow Knight')
	})

})
