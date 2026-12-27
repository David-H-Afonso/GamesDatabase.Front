import { createRef, useState } from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import type { PlaylistRules } from '@/models/api/Playlist'
import { blankPlaylistRules, describePlaylistRules } from '@/utils/playlistRules'
import i18n from '@/i18n'
import { PlaylistRulesFields, type PlaylistRulesFieldsHandle } from './PlaylistRulesFields'

vi.mock('@/services/PlaylistService/PlaylistService', () => ({ previewPlaylist: vi.fn().mockResolvedValue({ totalMatches: 0, returnedCount: 0, games: [] }) }))
const show = (initial: Partial<PlaylistRules> = {}) => {
	const ref = createRef<PlaylistRulesFieldsHandle>()
	const Editor = () => {
		const [rules, setRules] = useState<PlaylistRules>({ ...blankPlaylistRules(), ...initial })
		return <PlaylistRulesFields ref={ref} rules={rules} onChange={setRules} knownGames={[{ id: 5, name: 'Spyro' }]} />
	}
	renderWithProviders(<Editor />)
	return () => ref.current!.getValue()
}
const add = (block: number, condition: string) => userEvent.selectOptions(screen.getAllByLabelText('Add a condition…')[block], condition)

describe('conditions of an automatic playlist', () => {
	beforeEach(() => i18n.changeLanguage('en'))
	it('adds, edits and removes one condition at a time', async () => {
		const value = show()
		expect(screen.getByText(/every game in your library enters/)).toBeInTheDocument()
		await add(0, 'favorite')
		expect(value()).toMatchObject({ favorite: true })
		await add(0, 'grade')
		expect(screen.getByLabelText(`${i18n.t('gallery.rules.sortGrade')}: from`)).toHaveFocus()
		await userEvent.type(screen.getByLabelText(`${i18n.t('gallery.rules.sortGrade')}: from`), '80')
		expect(value()).toMatchObject({ favorite: true, minGrade: 80 })
		await userEvent.click(screen.getByRole('button', { name: 'Remove condition: Favorite' }))
		expect(value().favorite).toBeUndefined()
		expect(value().minGrade).toBe(80)
	})
	it('joins blocks with OR, ignores an empty one and keeps the name being typed in each', async () => {
		const value = show({ favorite: true })
		await userEvent.click(screen.getByRole('button', { name: /Or games that meet something else/ }))
		expect(value().anyOf).toEqual([])
		await add(1, 'name')
		fireEvent.change(screen.getByRole('searchbox', { name: i18n.t('gallery.search.nameLabel') }), { target: { value: 'Spyro' } })
		const rules = value()
		expect(rules.favorite).toBe(true)
		expect(rules.anyOf).toHaveLength(1)
		expect(rules.anyOf![0].nameSearch?.includeTerms).toEqual(['Spyro'])
		expect(rules.anyOf![0].favorite).toBeUndefined()
		expect(describePlaylistRules(rules, i18n.t)).toMatch(/^Favorite: Yes.* or .*Spyro/)
	})
	it('promotes the second block when the first one is removed', async () => {
		const value = show({ favorite: true, anyOf: [{ ...blankPlaylistRules(), minScore: 7 }] as PlaylistRules['anyOf'] })
		const [first] = screen.getAllByRole('group', { name: /\(\d\)$/ })
		await userEvent.click(within(first).getByRole('button', { name: 'Remove block' }))
		expect(value()).toMatchObject({ minScore: 7, anyOf: [] })
		expect(value().favorite).toBeUndefined()
	})
	it('does not offer two years that exclude each other', async () => {
		show({ playedYear: 2025 })
		expect(within(screen.getByLabelText('Add a condition…')).getByRole('option', { name: i18n.t('gallery.rules.gotyYear') })).toBeDisabled()
	})
	it('names the games added by hand and lets them go', async () => {
		const value = show({ includedGameIds: [5] })
		expect(screen.getByText('Spyro')).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Take out: Spyro' }))
		expect(value().includedGameIds).toEqual([])
	})
})
