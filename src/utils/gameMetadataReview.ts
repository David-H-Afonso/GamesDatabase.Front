import type { Game } from '@/models/api/Game'
import type {
	MetadataArtworkOption,
	MetadataArtworkRole,
	MetadataCandidate,
	MetadataField,
	MetadataGameCandidate,
	MetadataLookup,
	MetadataPreview,
} from '@/models/api/GameMetadata'

export type MetadataSearch = { name: string } & Pick<MetadataLookup, 'steamAppId' | 'wikidataId' | 'dekuDealsSlug' | 'launchBoxId' | 'steamGridDbId' | 'confirmDekuDeals'>
/** The chosen asset of each role. An absent role keeps the current image. */
export type MetadataImageChoices = Partial<Record<MetadataArtworkRole, string>>

export const metadataArtworkRoles = ['cover', 'hero', 'logo'] as const
export const isArtworkField = (field: MetadataField): field is MetadataArtworkRole => field === 'logo' || field === 'hero' || field === 'cover'
const empty = (value: unknown) => value == null || value === ''
export const suggestsEmptyField = (field: MetadataCandidate) => empty(field.current)
export const matchesCurrent = (field: MetadataCandidate) =>
	field.unchanged === true || (field.unchanged == null && field.current === field.value && (field.field !== 'critic' || field.currentCriticProvider === field.criticProvider))

/** What starts checked: only empty fields, or also everything that differs. */
export type MetadataFillMode = 'missing' | 'replace'
export const startsChecked = (field: MetadataCandidate, mode: MetadataFillMode) => suggestsEmptyField(field) || (mode === 'replace' && !matchesCurrent(field))

export const sameSuggestion = (previous: MetadataCandidate, fresh: MetadataCandidate) =>
	previous.field === fresh.field &&
	previous.current === fresh.current &&
	previous.value === fresh.value &&
	previous.source === fresh.source &&
	previous.url === fresh.url &&
	(previous.sourceHours ?? null) === (fresh.sourceHours ?? null) &&
	(previous.currentCriticProvider ?? null) === (fresh.currentCriticProvider ?? null) &&
	(previous.criticProvider ?? null) === (fresh.criticProvider ?? null) &&
	(previous.criticUrl ?? null) === (fresh.criticUrl ?? null) &&
	(previous.criticScope ?? null) === (fresh.criticScope ?? null)

/** Alternatives to the current image, which is never offered twice. */
export const artworkChoices = (preview: MetadataPreview, role: MetadataArtworkRole): MetadataArtworkOption[] => {
	const field = preview.fields.find((item) => item.field === role)
	if (!field) return []
	const options = preview.artworkOptions?.[role]
	const choices = options?.length ? options : typeof field.value === 'string' ? [{ assetId: '', role, value: field.value, source: field.source, url: field.url }] : []
	return choices.filter((option) => option.value !== field.current)
}

/** Replacing uses the recommended image only: when that is already the current one, a lesser alternative never takes its place. */
export const startingImage = (preview: MetadataPreview, role: MetadataArtworkRole, current: string | null | undefined, mode: MetadataFillMode) => {
	const choices = artworkChoices(preview, role)
	if (!current) return choices[0]
	return mode === 'replace' ? choices.find((option) => option.value === preview.fields.find((field) => field.field === role)?.value) : undefined
}

/** An older API lists one row per source instead of one per game. */
export const gameCandidates = (preview: MetadataPreview): MetadataGameCandidate[] =>
	preview.candidates ??
	preview.matches.map((match) => ({
		name: match.name,
		releaseYear: match.releaseYear,
		platforms: match.platforms ?? [],
		imageUrl: match.imageUrl,
		selected: preview.fields.some((field) => field.url === match.url),
		sources: [match],
	}))

const sourceId = <Key extends 'steamAppId' | 'wikidataId' | 'dekuDealsSlug' | 'launchBoxId' | 'steamGridDbId'>(candidate: MetadataGameCandidate, source: string, key: Key) =>
	candidate.sources.find((identity) => identity.source === source)?.[key]

/** A linked App ID is only changed from the game itself, never by a lookup. */
export const conflictsWithLinkedSteam = (candidate: MetadataGameCandidate, linkedAppId: number | null | undefined) => {
	const appId = sourceId(candidate, 'steam', 'steamAppId')
	return Boolean(linkedAppId && appId && appId !== linkedAppId)
}

/** Choosing a game sends every identity it has, so no source has to be chosen again. */
export const metadataSearchFor = (candidate: MetadataGameCandidate, linkedAppId: number | null | undefined): MetadataSearch => {
	const steamAppId = sourceId(candidate, 'steam', 'steamAppId')
	const ids = {
		steamAppId: linkedAppId ? undefined : steamAppId,
		wikidataId: sourceId(candidate, 'wikidata', 'wikidataId'),
		dekuDealsSlug: sourceId(candidate, 'dekudeals', 'dekuDealsSlug'),
		launchBoxId: sourceId(candidate, 'launchbox', 'launchBoxId'),
		steamGridDbId: sourceId(candidate, 'steamgriddb', 'steamGridDbId'),
	}
	return {
		name: candidate.name,
		...Object.fromEntries(Object.entries(ids).filter(([, value]) => value != null)),
		...(linkedAppId && !steamAppId && ids.dekuDealsSlug ? { confirmDekuDeals: true } : {}),
	}
}

const reviewFields = ['name', 'released', 'developer', 'critic', 'story', 'completion', ...metadataArtworkRoles] as const
export const missingFields = (game: Game, preview: MetadataPreview): MetadataField[] =>
	reviewFields.filter((field) => empty(game[field]) && !preview.fields.some((candidate) => candidate.field === field))

const unavailableSources: Record<string, string> = {
	steamUnavailable: 'Steam',
	wikidataUnavailable: 'Wikidata',
	durationSourceUnavailable: 'Deku Deals',
	criticSourceUnavailable: 'Deku Deals',
	platformCriticSourceUnavailable: 'Wikipedia',
	catalogSourceUnavailable: 'Deku Deals',
	artworkSourceUnavailable: 'SteamGridDB / LaunchBox',
}
export const failedSources = (preview: MetadataPreview) => [...new Set(preview.notices.flatMap((notice) => unavailableSources[notice] ?? []))]

export const metadataSourceNames: Record<string, string> = {
	steam: 'Steam',
	steamreviews: 'Steam',
	wikidata: 'Wikidata',
	dekudeals: 'Deku Deals',
	wikipedia: 'Wikipedia',
	steamgriddb: 'SteamGridDB',
	launchbox: 'LaunchBox',
	nintendo: 'Nintendo',
}
