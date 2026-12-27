import { LIBRARY, games, paged } from '../support/fixtures'

const box = (selector: string) => cy.get(selector).then(($element) => $element[0].getBoundingClientRect())

describe('Library header on a phone', () => {
	for (const theme of ['dark', 'gallery', 'light'])
		for (const width of [360, 393])
			it(`keeps three aligned rows before the games with the ${theme} theme at ${width}px`, () => {
				cy.viewport(width, 800)
				cy.login('Admin')
				cy.mockApiRoutes()
				cy.intercept('GET', /\/api\/games(\?.*)?$/, paged(games))
				cy.visit(LIBRARY, { onBeforeLoad: (window) => window.localStorage.setItem('theme', theme) })
				cy.get('.gdb-library-results .game-card').should('be.visible')
				cy.get('html').should('have.attr', 'data-theme', theme)
				cy.get('#sort-select').select('updatedat')

				box('.game-filters-chips__search-control').then((search) =>
					box('.game-filters-chips__advanced-btn').then((filters) =>
						box('.gdb-phone-sort-direction').then((direction) =>
							box('#sort-select').then((sort) =>
								box('.game-filters-chips__view-toggle').then((layouts) => {
									expect(filters.top, 'search and filters share a row').to.be.closeTo(search.top, 1)
									expect(layouts.top, 'order and layouts share a row').to.be.closeTo(direction.top, 1)
									expect(search.left, 'left edge').to.be.closeTo(direction.left, 1)
									expect(filters.right, 'right edge').to.be.closeTo(layouts.right, 1)
									expect(sort.right, 'the order arrow stays inside its box').to.be.lessThan(layouts.left)
									for (const control of [filters, direction, layouts]) expect(control.height).to.be.at.least(44)
								})
							)
						)
					)
				)
				for (const control of [
					'.game-filters-chips__field--sort',
					'.gdb-phone-sort-direction',
					'.game-filters-chips__view-toggle',
					'.game-filters-chips__advanced-btn',
					'.game-filters-chips__search-control',
				])
					cy.get(control).first().should('have.css', 'border-bottom-width', '1px').and('have.css', 'border-bottom-style', 'solid').and('have.css', 'height', '44px')
				cy.get('#sort-select').should(($select) => expect(parseFloat(getComputedStyle($select[0]).paddingRight)).to.be.at.least(8))
				box('.gdb-library-results .game-card').then((card) => expect(card.top, 'first game').to.be.lessThan(260))
				cy.document().then((page) => expect(page.documentElement.scrollWidth).to.be.at.most(width))
			})

	it('starts and ends selection from the game count', () => {
		cy.viewport(393, 800)
		cy.login('Admin')
		cy.mockApiRoutes()
		cy.visit(LIBRARY)
		cy.get('.gdb-count-select').should('be.visible').find('.gdb-icon').should('be.visible')
		cy.get('.gdb-count-select').click().should('have.attr', 'aria-pressed', 'true')
		cy.get('.gdb-library-results .gdb-game-select-target').should('exist')
		cy.get('.gdb-count-select').click().should('have.attr', 'aria-pressed', 'false')
	})
})
