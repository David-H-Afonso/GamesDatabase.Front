import { environment } from '@/environments'
import { customFetch } from '@/utils/customFetch'
import type { Game } from '@/models/api/Game'
import type {
	MetadataArtworkOption,
	MetadataArtworkRole,
	MetadataCandidate,
	MetadataField,
	MetadataGameCandidate,
	MetadataIdentity,
	MetadataLookup,
	MetadataPreview,
} from '@/models/api/GameMetadata'
import { metadataCriticUrl, metadataSourceUrl } from '@/utils/gameMetadataLinks'

const fields = new Set<MetadataField>(['name', 'released', 'developer', 'critic', 'logo', 'hero', 'cover', 'story', 'completion'])
const scalar = (value: unknown) => value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))
const sources = ['steam', 'steamreviews', 'wikidata', 'wikipedia', 'dekudeals', 'steamgriddb', 'launchbox', 'nintendo']
const artworkOnlySources = new Set(['steamgriddb', 'launchbox', 'nintendo'])
const criticScopes: Record<string, string> = { steam: 'steam-edition', steamreviews: 'steam-edition', wikipedia: 'own-platform' }
const criticProviders = ['Metacritic', 'OpenCritic', 'SteamDB']
const artworkRoles = new Set<MetadataArtworkRole>(['logo', 'hero', 'cover'])
const artworkCatalogHosts: Record<string, string> = {
	launchbox: 'gamesdb.launchbox-app.com',
	wikidata: 'www.wikidata.org',
	dekudeals: 'www.dekudeals.com',
	nintendo: 'www.nintendo.com',
}
const validArtworkOption = (option: MetadataArtworkOption, role: MetadataArtworkRole) => {
	if (
		!option ||
		option.role !== role ||
		typeof option.assetId !== 'string' ||
		typeof option.value !== 'string' ||
		typeof option.selectionToken !== 'string' ||
		!option.selectionToken.trim() ||
		option.selectionToken.length > 65536 ||
		(option.width != null && (!Number.isSafeInteger(option.width) || option.width <= 0 || option.width > 10000)) ||
		(option.height != null && (!Number.isSafeInteger(option.height) || option.height <= 0 || option.height > 10000))
	)
		return false
	try {
		const image = new URL(option.value)
		if (image.protocol !== 'https:' || image.username || image.password || image.port || image.hash) return false
		if (option.source === 'steam') {
			const validId =
				option.assetId === `steam-${role}-default` ||
				(role === 'logo' ? /^steam-logo-[1-9]\d*$/.test(option.assetId) : role === 'hero' && /^steam-hero-(store|panorama)$/.test(option.assetId))
			return (
				validId &&
				option.steamGridDbId == null &&
				/^https:\/\/store\.steampowered\.com\/app\/[1-9]\d*\/$/.test(option.url) &&
				/\.(steamstatic\.com|steamusercontent\.com|akamaihd\.net)$/.test(image.hostname)
			)
		}
		if (option.source !== 'steamgriddb' && Object.hasOwn(artworkCatalogHosts, option.source)) {
			return (
				option.assetId === `${option.source}-${role}-default` &&
				option.steamGridDbId == null &&
				Boolean(metadataSourceUrl(option.url)) &&
				new URL(option.url).hostname === artworkCatalogHosts[option.source]
			)
		}
		const wordmark = role === 'logo' && /^wordmark-[1-9]\d{0,9}$/.test(option.assetId)
		const imagePath = wordmark
			? /^\/logo\/[a-f0-9]+\.(?:png|jpe?g|webp)$/i
			: role === 'logo'
				? /^\/icon\/[a-f0-9]+\.(?:png|jpe?g|webp|ico)$/i
				: new RegExp(`^/${role === 'hero' ? 'hero' : 'grid'}/[a-f0-9]+\\.(?:png|jpe?g|webp)$`, 'i')
		return (
			option.source === 'steamgriddb' &&
			(wordmark || /^[1-9]\d{0,9}$/.test(option.assetId)) &&
			Number.isSafeInteger(option.steamGridDbId) &&
			Number(option.steamGridDbId) > 0 &&
			option.url === `https://www.steamgriddb.com/game/${option.steamGridDbId}` &&
			['cdn.steamgriddb.com', 'cdn2.steamgriddb.com'].includes(image.hostname) &&
			imagePath.test(image.pathname)
		)
	} catch {
		return false
	}
}
const criticEvidence = (candidate: MetadataCandidate, reviewVersion?: number) => {
	if (candidate.field !== 'critic') return true
	const provider = candidate.criticProvider ?? (candidate.source === 'steam' && reviewVersion !== 2 ? 'Metacritic' : undefined)
	return (
		Number.isSafeInteger(candidate.value) &&
		Number(candidate.value) >= 0 &&
		Number(candidate.value) <= 100 &&
		criticProviders.includes(provider ?? '') &&
		(provider === 'SteamDB') === (candidate.source === 'steamreviews') &&
		candidate.source !== 'wikidata' &&
		(!criticScopes[candidate.source] || candidate.source === 'steamreviews' || provider === 'Metacritic') &&
		(candidate.source !== 'dekudeals' || metadataCriticUrl(provider, candidate.criticUrl)) &&
		(candidate.criticUrl == null || metadataCriticUrl(provider, candidate.criticUrl)) &&
		(candidate.currentCriticProvider == null || criticProviders.includes(candidate.currentCriticProvider)) &&
		(candidate.criticScope == null || ['steam-edition', 'own-platform', 'listed-platform'].includes(candidate.criticScope)) &&
		(reviewVersion !== 2 || (candidate.criticProvider != null && candidate.criticScope === (criticScopes[candidate.source] ?? 'listed-platform'))) &&
		(!['dekudeals', 'wikipedia', 'steamreviews'].includes(candidate.source) || reviewVersion === 2) &&
		(!candidate.unchanged || reviewVersion !== 2 || candidate.currentCriticProvider === provider)
	)
}

const invalidIdentity = (identity: MetadataIdentity) =>
	!identity ||
	typeof identity.name !== 'string' ||
	typeof identity.url !== 'string' ||
	!sources.includes(identity.source) ||
	(identity.releaseYear != null && (!Number.isSafeInteger(identity.releaseYear) || identity.releaseYear < 1950 || identity.releaseYear > 2200)) ||
	(identity.platforms != null &&
		(!Array.isArray(identity.platforms) ||
			identity.platforms.length > 20 ||
			identity.platforms.some((platform) => typeof platform !== 'string' || !platform.trim() || platform.length > 150))) ||
	(identity.launchBoxId != null &&
		(identity.source !== 'launchbox' ||
			!Number.isSafeInteger(identity.launchBoxId) ||
			Number(identity.launchBoxId) <= 0 ||
			!new RegExp(`^https://gamesdb\\.launchbox-app\\.com/games/details/${identity.launchBoxId}-[a-z0-9-]+$`).test(identity.url))) ||
	(identity.source === 'launchbox' && identity.launchBoxId == null) ||
	(identity.steamGridDbId != null &&
		(identity.source !== 'steamgriddb' ||
			!Number.isSafeInteger(identity.steamGridDbId) ||
			Number(identity.steamGridDbId) <= 0 ||
			identity.url !== `https://www.steamgriddb.com/game/${identity.steamGridDbId}`)) ||
	(identity.source === 'steamgriddb' && identity.steamGridDbId == null) ||
	(identity.source === 'dekudeals' &&
		(typeof identity.dekuDealsSlug !== 'string' ||
			identity.dekuDealsSlug.length > 160 ||
			!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(identity.dekuDealsSlug) ||
			identity.url !== `https://www.dekudeals.com/items/${identity.dekuDealsSlug}`))

const invalidGame = (game: MetadataGameCandidate) =>
	!game ||
	typeof game.name !== 'string' ||
	!game.name.trim() ||
	typeof game.selected !== 'boolean' ||
	!Array.isArray(game.platforms) ||
	game.platforms.some((platform) => typeof platform !== 'string') ||
	(game.releaseYear != null && !Number.isSafeInteger(game.releaseYear)) ||
	(game.imageUrl != null && typeof game.imageUrl !== 'string') ||
	!Array.isArray(game.sources) ||
	!game.sources.length ||
	game.sources.some(invalidIdentity)

export const previewGameMetadata = async (id: number, lookup: MetadataLookup, signal?: AbortSignal) => {
	const data = await customFetch<MetadataPreview>(environment.apiRoutes.games.metadataPreview(id), { method: 'POST', body: lookup, signal, timeout: 30000 })
	if (
		!data ||
		data.overwrite !== lookup.overwrite ||
		(data.reviewVersion != null && ![1, 2].includes(data.reviewVersion)) ||
		!Array.isArray(data.fields) ||
		!Array.isArray(data.matches) ||
		!Array.isArray(data.notices) ||
		data.fields.length > 9 ||
		data.matches.length > 12 ||
		(data.reviewExpiresInSeconds != null && (!Number.isSafeInteger(data.reviewExpiresInSeconds) || data.reviewExpiresInSeconds <= 0 || data.reviewExpiresInSeconds > 3600)) ||
		data.fields.some(
			(candidate) =>
				!candidate ||
				!fields.has(candidate.field) ||
				candidate.value === null ||
				!scalar(candidate.value) ||
				!scalar(candidate.current) ||
				!sources.includes(candidate.source) ||
				typeof candidate.url !== 'string' ||
				(['wikipedia', 'steamreviews'].includes(candidate.source) && candidate.field !== 'critic') ||
				(artworkOnlySources.has(candidate.source) && !['logo', 'hero', 'cover'].includes(candidate.field)) ||
				!criticEvidence(candidate, data.reviewVersion) ||
				(candidate.unchanged != null && typeof candidate.unchanged !== 'boolean') ||
				(candidate.unchanged === true && candidate.current !== candidate.value) ||
				(candidate.sourceHours != null &&
					(typeof candidate.sourceHours !== 'number' || !Number.isFinite(candidate.sourceHours) || candidate.sourceHours <= 0 || candidate.sourceHours > 100000)) ||
				(['story', 'completion'].includes(candidate.field) &&
					(candidate.source !== 'dekudeals' || !Number.isSafeInteger(candidate.value) || Number(candidate.value) <= 0 || candidate.sourceHours == null))
		) ||
		new Set(data.fields.map((candidate) => candidate.field)).size !== data.fields.length ||
		data.matches.some(invalidIdentity) ||
		(data.candidates != null && (!Array.isArray(data.candidates) || data.candidates.length > 8 || data.candidates.some(invalidGame))) ||
		(data.artworkOptions != null &&
			(typeof data.artworkOptions !== 'object' ||
				Array.isArray(data.artworkOptions) ||
				Object.entries(data.artworkOptions).some(
					([role, options]) =>
						!artworkRoles.has(role as MetadataArtworkRole) ||
						!Array.isArray(options) ||
						options.length > (role === 'logo' ? 40 : 20) ||
						options.some((option) => !validArtworkOption(option, role as MetadataArtworkRole)) ||
						new Set(options.map((option) => option.assetId)).size !== options.length
				))) ||
		data.notices.some((notice) => typeof notice !== 'string')
	)
		throw new Error('Invalid metadata preview')
	// Older APIs may ignore newly added scope switches. Never reselect a group
	// that the user explicitly unchecked, even if a legacy response includes it.
	const selected = data.fields.filter(
		(candidate) =>
			!(
				(candidate.field === 'critic' && lookup.includeCritic === false) ||
				(['story', 'completion'].includes(candidate.field) && lookup.includeDurations === false) ||
				(['logo', 'hero', 'cover'].includes(candidate.field) && !lookup.includeArtwork)
			)
	)
	return selected.length === data.fields.length ? data : { ...data, fields: selected }
}
export const applyGameMetadata = (id: number, token: string, fields: MetadataField[], signal?: AbortSignal, artworkChoices?: Partial<Record<MetadataArtworkRole, string>>) =>
	customFetch<{ game: Game; appliedFields: MetadataField[]; unchangedFields?: MetadataField[] }>(environment.apiRoutes.games.metadataApply(id), {
		method: 'POST',
		body: { token, fields, ...(artworkChoices && Object.keys(artworkChoices).length ? { artworkChoices } : {}) },
		signal,
		timeout: 30000,
	})

export const setMetadataArtworkPreference = async (id: number, token: string, dismissed: boolean, signal?: AbortSignal) => {
	const result = await customFetch<{ dismissed: boolean }>(environment.apiRoutes.games.metadataArtworkPreferences(id), {
		method: 'PUT',
		body: { token, dismissed },
		signal,
		timeout: 15000,
	})
	if (!result || result.dismissed !== dismissed) throw new Error('Invalid artwork preference response')
	return result.dismissed
}
