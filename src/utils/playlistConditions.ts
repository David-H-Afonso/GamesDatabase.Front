import type { PlaylistConditions, PlaylistRules } from '@/models/api/Playlist'
import { localReleaseTimeZone } from './localTimeZone'

type Field = keyof PlaylistConditions
type Common = { id: string; label: string; group: ConditionGroup }
export type ConditionGroup = 'basics' | 'ratings' | 'time' | 'dates' | 'steam'
/** What a game must meet, as the editor offers it: one entry per condition, never one per stored field. */
export type PlaylistCondition =
	| (Common & { kind: 'name' })
	| (Common & { kind: 'options'; field: Field; catalog: 'statuses' | 'platforms' | 'playedStatuses' | 'playWith' })
	| (Common & { kind: 'yesNo'; field: Field })
	| (Common & { kind: 'flag'; field: 'playingNow' | 'upcomingReleases' })
	| (Common & { kind: 'year'; field: Field })
	| (Common & { kind: 'range'; from: Field; to: Field; min: number; max?: number; step?: number })
	| (Common & { kind: 'dates'; from: Field; to: Field })

export const playlistConditions: PlaylistCondition[] = [
	{ id: 'name', group: 'basics', label: 'gallery.rules.name', kind: 'name' },
	{ id: 'statuses', group: 'basics', label: 'gallery.rules.statuses', kind: 'options', field: 'statusIds', catalog: 'statuses' },
	{ id: 'excludedStatuses', group: 'basics', label: 'gallery.rules.excludedStatuses', kind: 'options', field: 'excludedStatusIds', catalog: 'statuses' },
	{ id: 'platforms', group: 'basics', label: 'gallery.rules.platforms', kind: 'options', field: 'platformIds', catalog: 'platforms' },
	{ id: 'playedStatuses', group: 'basics', label: 'gallery.rules.playedStatuses', kind: 'options', field: 'playedStatusIds', catalog: 'playedStatuses' },
	{ id: 'playWith', group: 'basics', label: 'gallery.rules.playWith', kind: 'options', field: 'playWithIds', catalog: 'playWith' },
	{ id: 'favorite', group: 'basics', label: 'gallery.rules.favorite', kind: 'yesNo', field: 'favorite' },
	{ id: 'playingNow', group: 'basics', label: 'gallery.rules.playingNow', kind: 'flag', field: 'playingNow' },
	{ id: 'hasReview', group: 'basics', label: 'gallery.rules.hasReview', kind: 'yesNo', field: 'hasReview' },
	{ id: 'hasReplays', group: 'basics', label: 'gallery.rules.hasReplays', kind: 'yesNo', field: 'hasReplays' },
	{ id: 'hasAllArtwork', group: 'basics', label: 'gallery.rules.hasAllArtwork', kind: 'yesNo', field: 'hasAllArtwork' },
	{ id: 'hasGrade', group: 'ratings', label: 'gallery.rules.hasGrade', kind: 'yesNo', field: 'hasGrade' },
	{ id: 'grade', group: 'ratings', label: 'gallery.rules.sortGrade', kind: 'range', from: 'minGrade', to: 'maxGrade', min: 0, max: 100 },
	{ id: 'critic', group: 'ratings', label: 'gallery.rules.sortCritic', kind: 'range', from: 'minCritic', to: 'maxCritic', min: 0, max: 100 },
	{ id: 'score', group: 'ratings', label: 'gallery.rules.sortScore', kind: 'range', from: 'minScore', to: 'maxScore', min: 0, max: 10, step: 0.01 },
	{ id: 'story', group: 'time', label: 'gallery.rules.story', kind: 'range', from: 'minStory', to: 'maxStory', min: 0 },
	{ id: 'completion', group: 'time', label: 'gallery.rules.completion', kind: 'range', from: 'minCompletion', to: 'maxCompletion', min: 0 },
	{ id: 'hours', group: 'time', label: 'gallery.rules.hours', kind: 'range', from: 'minHours', to: 'maxHours', min: 0 },
	{ id: 'gotyYear', group: 'dates', label: 'gallery.rules.gotyYear', kind: 'year', field: 'gotyYear' },
	{ id: 'playedYear', group: 'dates', label: 'gallery.rules.playedYear', kind: 'year', field: 'playedYear' },
	{ id: 'releaseYear', group: 'dates', label: 'gallery.rules.releaseYear', kind: 'year', field: 'releaseYear' },
	{ id: 'releasedFromYear', group: 'dates', label: 'gallery.rules.releasedIn', kind: 'year', field: 'releasedFromYear' },
	{ id: 'releasedToYear', group: 'dates', label: 'gallery.rules.releasedTo', kind: 'year', field: 'releasedToYear' },
	{ id: 'upcoming', group: 'dates', label: 'gallery.rules.upcoming', kind: 'flag', field: 'upcomingReleases' },
	{ id: 'started', group: 'dates', label: 'gallery.rules.started', kind: 'dates', from: 'startedFrom', to: 'startedTo' },
	{ id: 'finished', group: 'dates', label: 'gallery.rules.finished', kind: 'dates', from: 'finishedFrom', to: 'finishedTo' },
	{ id: 'added', group: 'dates', label: 'gallery.rules.added', kind: 'dates', from: 'addedFrom', to: 'addedTo' },
	{ id: 'steam', group: 'steam', label: 'gallery.rules.steam', kind: 'yesNo', field: 'hasSteam' },
	{ id: 'completed', group: 'steam', label: 'gallery.rules.completed', kind: 'yesNo', field: 'fullCompletion' },
	{ id: 'strict', group: 'steam', label: 'gallery.rules.strict', kind: 'yesNo', field: 'allAchievements' },
]
export const conditionGroups: ConditionGroup[] = ['basics', 'ratings', 'time', 'dates', 'steam']
/** The API accepts only one of these in a set of conditions. */
export const exclusiveYears = ['gotyYear', 'playedYear', 'releaseYear']

export const conditionFields = (condition: PlaylistCondition): Field[] =>
	condition.kind === 'name'
		? ['nameSearch', 'search']
		: condition.kind === 'range' || condition.kind === 'dates'
			? [condition.from, condition.to]
			: condition.id === 'upcoming'
				? ['upcomingReleases', 'releaseTimeZone']
				: [condition.field]
const isSet = (value: unknown) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && value !== '' && value !== false)

export const hasCondition = (value: PlaylistConditions, condition: PlaylistCondition) => {
	if (condition.kind === 'name') return Boolean(value.nameSearch?.includeTerms.length || value.nameSearch?.excludeTerms.length || value.search?.trim())
	// "No" is an answer; only an unanswered question leaves the condition out.
	if (condition.kind === 'yesNo') return value[condition.field] != null
	return conditionFields(condition).some((field) => isSet(value[field]))
}
export const activeConditions = (value: PlaylistConditions) => playlistConditions.filter((condition) => hasCondition(value, condition))

export const withoutCondition = <T extends PlaylistConditions>(value: T, condition: PlaylistCondition): T => ({
	...value,
	...Object.fromEntries(conditionFields(condition).map((field) => [field, Array.isArray(value[field]) ? [] : undefined])),
})
/** The value a condition starts with, for the ones that mean something before the user types. */
export const conditionDefaults = (condition: PlaylistCondition): Partial<PlaylistConditions> => {
	if (condition.kind === 'yesNo') return { [condition.field]: true }
	if (condition.kind === 'year') return { [condition.field]: new Date().getFullYear() }
	if (condition.kind === 'flag') return condition.field === 'upcomingReleases' ? { upcomingReleases: true, releaseTimeZone: localReleaseTimeZone() } : { playingNow: true }
	return {}
}

export const blankConditions = (): PlaylistConditions => ({ statusIds: [], platformIds: [], playedStatusIds: [] })

/** The sets of conditions of some rules; a game enters when it meets all of any set. */
export const conditionSets = ({ anyOf, ...base }: PlaylistRules): PlaylistConditions[] => [base, ...(anyOf ?? [])]

const everyField = [...new Set(playlistConditions.flatMap(conditionFields))]
const pickConditions = (value: PlaylistConditions) => Object.fromEntries(everyField.map((field) => [field, value[field]])) as Partial<PlaylistConditions>

/** Writes the sets back. An empty set would let every game in and cancel the others, so it is left out. */
export const withConditionSets = (rules: PlaylistRules, sets: PlaylistConditions[]): PlaylistRules => {
	const used = sets.filter((set) => activeConditions(set).length)
	const [first = blankConditions(), ...others] = used
	return {
		...rules,
		...pickConditions(first),
		statusIds: first.statusIds ?? [],
		platformIds: first.platformIds ?? [],
		playedStatusIds: first.playedStatusIds ?? [],
		anyOf: others.map((set) => ({ ...blankConditions(), ...pickConditions(set) })),
	}
}
