import type { PlaylistConditions, PlaylistRules } from '@/models/api/Playlist'
import { createNameSearch } from './nameSearch'
import { activeConditions, conditionFields, conditionSets, type PlaylistCondition } from './playlistConditions'

export const blankPlaylistRules = (): PlaylistRules => ({
	statusIds: [],
	platformIds: [],
	playedStatusIds: [],
	sortBy: 'Name',
	sortDescending: false,
	orderedGameIds: [],
	excludedGameIds: [],
	statusPriorityIds: [],
	anyOf: [],
	groupByStatus: false,
})
export const playlistNameSearch = (rules: PlaylistConditions) =>
	createNameSearch(rules.nameSearch ?? (rules.search ? { includeTerms: [rules.search], caseSensitive: true, accentSensitive: true } : {}))

type Translate = (key: string, values?: Record<string, unknown>) => string
export type RuleCatalogs = Partial<Record<'statuses' | 'platforms' | 'playedStatuses' | 'playWith', Array<{ id: number; name: string }>>>

const describeName = (rules: PlaylistConditions, t: Translate) => {
	const parts: string[] = [],
		search = rules.nameSearch
	if (search?.includeTerms.length)
		parts.push(
			search.matchType === 'exact'
				? `${t('gallery.search.exact')} · ${t(search.matchMode === 'all' ? 'gallery.search.allTerms' : 'gallery.search.anyTerms')}: ${search.includeTerms.join(' · ')}`
				: t(search.matchMode === 'all' ? 'gallery.rules.includeAll' : 'gallery.rules.includeAny', { terms: search.includeTerms.join(' · ') })
		)
	else if (!search && rules.search) parts.push(t('gallery.rules.legacySearch', { term: rules.search }))
	if (search?.excludeTerms.length) parts.push(t('gallery.rules.exclude', { terms: search.excludeTerms.join(' · ') }))
	return parts
}
const describeCondition = (condition: PlaylistCondition, rules: PlaylistConditions, t: Translate, catalogs?: RuleCatalogs): string => {
	const label = t(condition.label)
	switch (condition.kind) {
		case 'name':
			return describeName(rules, t).join(' · ')
		case 'options':
			return `${label}: ${(rules[condition.field] as number[]).map((id) => catalogs?.[condition.catalog]?.find((value) => value.id === id)?.name ?? `#${id}`).join(' / ')}`
		case 'yesNo':
			return `${label}: ${t(rules[condition.field] ? 'gallery.rules.yes' : 'gallery.rules.no')}`
		case 'flag':
			return condition.field === 'upcomingReleases' ? t('gallery.rules.upcomingSummary', { timeZone: rules.releaseTimeZone ?? 'UTC' }) : label
		case 'year': {
			const year = rules[condition.field]
			return condition.id === 'gotyYear'
				? `GOTY ${year}`
				: condition.id === 'playedYear' || condition.id === 'releaseYear'
					? t(`gallery.rules.${condition.id}Summary`, { year })
					: `${label}: ${year}`
		}
		default: {
			const from = rules[condition.from],
				to = rules[condition.to]
			return `${label}: ${t(from == null ? 'gallery.rules.atMost' : to == null ? 'gallery.rules.atLeast' : 'gallery.rules.between', { from, to })}`
		}
	}
}
/** Each condition of one set in words, marking the ones that have any of the given fields. */
export const describeConditionList = (rules: PlaylistConditions, t: Translate, catalogs?: RuleCatalogs, unmetFields: string[] = []) =>
	activeConditions(rules).map((condition) => ({
		text: describeCondition(condition, rules, t, catalogs),
		unmet: conditionFields(condition).some((field) => unmetFields.includes(field)),
	}))
export const describePlaylistRules = (rules: PlaylistRules, t: Translate, catalogs?: RuleCatalogs) =>
	conditionSets(rules)
		.map((set) =>
			describeConditionList(set, t, catalogs)
				.map(({ text }) => text)
				.join(' · ')
		)
		.filter(Boolean)
		.join(` ${t('gallery.rules.orSeparator')} `) || t('gallery.rules.allLibrary')
