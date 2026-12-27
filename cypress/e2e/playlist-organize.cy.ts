import { API } from '../support/fixtures'

const list = (id: number, name: string, groupId: number | null, sortOrder: number) => ({
	id,
	name,
	groupId,
	sortOrder,
	isAutomatic: false,
	maxLength: null,
	gameCount: 0,
	updatedAt: '',
	createdAt: '',
	items: [],
})
const lists = [list(7, 'First list', 1, 0), list(8, 'Second list', 1, 1)]

// The arrow buttons are gone: the keyboard orders lists and folders from their grip.
describe('Organizing playlists with the keyboard', () => {
	beforeEach(() => {
		cy.login('StandardUser', 'Standard')
		cy.mockApiRoutes()
		cy.intercept('GET', `${API}/playlists`, lists)
		cy.intercept('GET', `${API}/playlists/7`, lists[0])
		cy.intercept('GET', `${API}/playlists/groups`, [{ id: 1, name: 'Fixture folder', sortOrder: 1 }])
		cy.intercept('POST', `${API}/playlists/reorder`, { statusCode: 204 }).as('reorderLists')
		cy.intercept('POST', `${API}/playlists/groups/reorder`, { statusCode: 204 }).as('reorderFolders')
		cy.visit('/#/playlists/7')
		organize()
	})

	const organize = () => {
		cy.get('.playlist-library__header-actions .gdb-context-menu > button').click()
		cy.contains('button', 'Move and sort several').click()
	}

	const move = (grip: string, arrow: '{upArrow}' | '{downArrow}') => {
		cy.get(`[aria-label="${grip}"]`).focus().type(' ', { force: true })
		// dnd-kit measures on the next frames before it accepts a direction.
		cy.wait(150)
		cy.focused().type(arrow, { force: true })
		cy.wait(150)
		cy.focused().type(' ', { force: true })
	}

	it('moves a list down inside its folder', () => {
		move('Move First list', '{downArrow}')
		cy.wait('@reorderLists').its('request.body.orderedIds').should('deep.equal', [8, 7])
	})

	it('moves a folder above the ungrouped lists', () => {
		cy.intercept('GET', `${API}/playlists`, [...lists, list(9, 'Loose list', null, 2)])
		cy.reload()
		organize()
		move('Reorder group Fixture folder', '{upArrow}')
		cy.wait('@reorderFolders').its('request.body.orderedIds').should('deep.equal', [1, 0])
	})
})
