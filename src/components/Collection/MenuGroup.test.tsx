import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { CollectionMenu } from './CollectionMenu'
import { MenuChoice, MenuGroup } from './MenuGroup'

const choose = vi.fn()
const open = async () => {
	renderWithProviders(
		<CollectionMenu label='Fixture actions'>
			{() => (
				<>
					<button type='button'>First action</button>
					<MenuGroup id='status' label='Status' value='Playing'>
						{(back) =>
							['Playing', 'Finished'].map((label) => (
								<MenuChoice
									key={label}
									label={label}
									chosen={label === 'Playing'}
									onChoose={() => {
										back()
										choose(label)
									}}
								/>
							))
						}
					</MenuGroup>
				</>
			)}
		</CollectionMenu>
	)
	const user = userEvent.setup()
	await user.click(screen.getByRole('button', { name: 'Fixture actions' }))
	return { user, panel: within(screen.getByRole('dialog', { name: 'Fixture actions' })) }
}

describe('nested part of a menu', () => {
	beforeEach(async () => {
		vi.clearAllMocks()
		await i18n.changeLanguage('en')
	})
	it('shows the current value, opens on it and returns to its row after choosing', async () => {
		const { user, panel } = await open()
		await user.click(panel.getByRole('button', { name: /^Status ?Playing$/ }))
		expect(panel.getByRole('button', { name: 'Playing' })).toHaveFocus()
		await user.click(panel.getByRole('button', { name: 'Finished' }))
		expect(choose).toHaveBeenCalledExactlyOnceWith('Finished')
		expect(panel.getByRole('button', { name: /^Status ?Playing$/ })).toHaveFocus()
	})
	it('Escape goes back one step before closing the menu', async () => {
		const { user, panel } = await open()
		await user.click(panel.getByRole('button', { name: /^Status ?Playing$/ }))
		await user.keyboard('{Escape}')
		expect(panel.getByRole('button', { name: /^Status ?Playing$/ })).toHaveFocus()
		await user.keyboard('{Escape}')
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
	})
})
