import { environment } from '@/environments'
import { customFetch } from '@/utils/customFetch/customFetch'
import { collectionChanged } from '@/services/CollectionService/collectionEvents'
import type { GameArtworkRole, SteamArtwork } from '@/models/api/SteamArtwork'

const base = environment.apiRoutes.steam

export interface SteamProfile {
	steamId: string
	steamNickname: string
	steamAvatarUrl?: string
	steamLinkedAt?: string
}

export interface SteamLibraryGame {
	appId: number
	name: string
	playtimeForever: number
	playtime2Weeks?: number
	iconUrl?: string
	logoUrl?: string
	gdbGameId?: number
	gdbGameName?: string
}

export interface SteamImportResult {
	success: boolean
	error?: string
	created: number
	linked: number
	skipped: number
	importedGames: SteamImportedGame[]
}

export interface SteamImportedGame {
	appId: number
	gdbGameId?: number
	name: string
	action: 'created' | 'linked' | 'skipped' | 'exists' | 'error'
	error?: string
}

export interface SteamSyncResult {
	success?: boolean
	error?: string
	gamesUpdated?: number
	achievementsUpdated?: number
	syncedGames?: number
	syncedAchievements?: number
	errors?: string[]
	achievementsSyncSucceeded?: boolean
	warnings?: string[]
	totalGames?: number
	processedGames?: number
	failedGames?: number
	warningCount?: number
	infoCount?: number
	reasonCounts?: Record<string, number>
	issues?: SteamSyncIssue[]
}

export interface SteamWishlistItem {
	gdbGameId?: number
	appId: number
	name: string
	position: number
	firstImportedAt: string
	lastSeenAt: string
	/** Steam's header art: empty when it has none, missing until it is asked for. */
	headerImageUrl?: string | null
	/** Already in the library; Steam may still list it as wished. */
	ownedAt?: string | null
	decision?: SteamWishlistDecision | null
}

/** A recommendation chosen by hand, with the prices it was chosen at. */
export interface SteamWishlistDecision {
	action: string
	country: string
	steamMinor?: number
	keyMinor?: number
	currency?: string
	alternative?: 'available' | 'missing' | 'unknown'
	decidedAt: string
}

export interface SteamWishlistImportResult {
	total: number
	added: number
	updated: number
	removed: number
	owned?: number
	complete: boolean
	readStatus?: 'complete' | 'partial' | 'blocked' | 'failed'
	pagesRead?: number
	importedAt: string
	source: 'steam-browser' | 'steam-extension' | 'steam-api'
}

export interface SteamWishlistPrice {
	observedLowMinor?: number
	observedSince?: string
	/** The last price that could be read, when the latest check found none. */
	lastKnownMinor?: number
	lastKnownCurrency?: string
	lastKnownAt?: string
	appId: number
	provider: string
	country: string
	status: 'ok' | 'unavailable' | 'error' | 'unknown'
	finalMinor?: number
	initialMinor?: number
	currency?: string
	discountPercent?: number
	isFree?: boolean
	sourceUrl?: string
	checkedAt: string
}

export interface SteamWishlistAnalysisItem {
	appId: number
	name: string
	status: 'pending' | 'waiting' | 'working' | 'ok' | 'unknown' | 'failed' | 'cancelled'
	attempts: number
	errorCode?: string
	isDlc?: boolean
	onlineHeavy?: boolean
	sources?: Partial<Record<string, SteamWishlistBrowserObservation>>
	keyPrices?: SteamWishlistKeyPrices
	/** Added here from the saved list, never sent by an analysis. */
	decision?: SteamWishlistDecision | null
}

/** gg.deals: cheapest key shop and cheapest official store of one game. Shown only next to a link to gg.deals, as its terms ask. */
export interface SteamWishlistKeyPrices {
	keyshopMinor?: number
	storeMinor?: number
	lowestKeyshopMinor?: number
	lowestStoreMinor?: number
	currency?: string
	sourceUrl?: string
	checkedAt: string
}

export interface SteamWishlistBrowserObservation {
	status: 'pending' | 'ok' | 'unknown' | 'blocked' | 'unavailable' | 'skipped' | 'cancelled'
	reason?: string
	sourceUrl?: string
	currency?: string
	finalMinor?: number
	edition?: string
	region?: string
	merchant?: string
	badgeId?: string
	size?: string
	coverUrl?: string
	tags?: string[]
	links?: SteamWishlistSourceLink[]
	alreadyAvailable?: boolean
	unverifiedGift?: { finalMinor: number; currency: string; merchant: string }
	correctionSource?: string
	checkedAt?: string
	previous?: SteamWishlistBrowserObservation
}

export interface SteamWishlistSourceLink {
	id: string
	labelEs: string
	labelEn: string
	href: string
}

export interface SteamWishlistSourceBadge {
	id: string
	labelEs: string
	labelEn: string
	tone: 'good' | 'caution' | 'bad'
}

export interface SteamWishlistSource {
	id: string
	name: string
	skipsDlc: boolean
	badges: SteamWishlistSourceBadge[]
}

export interface SteamWishlistAnalysisJob {
	id: string
	country: string
	state: 'queued' | 'running' | 'waiting' | 'waitingBrowser' | 'cancelling' | 'completed' | 'completedPartial' | 'cancelled'
	cancelRequested: boolean
	total: number
	processed: number
	succeeded: number
	unknown: number
	failed: number
	currentAppId?: number
	createdAt: string
	updatedAt: string
	finishedAt?: string
	items: SteamWishlistAnalysisItem[]
}

export interface SteamSyncIssue {
	gameId: number
	steamAppId: number
	gameName: string
	severity: 'error' | 'warning' | 'info'
	code: string
}

export interface SteamSyncJob {
	id: string
	state: 'queued' | 'running' | 'completed' | 'failed' | 'interrupted'
	createdAt: string
	startedAt?: string
	finishedAt?: string
	totalGames: number
	processedGames: number
	gamesUpdated: number
	achievementsUpdated: number
	failedGames: number
	warningCount: number
	infoCount?: number
	reasonCounts?: Record<string, number>
	issues?: SteamSyncIssue[]
	issuesTruncated?: boolean
	currentGameName?: string
	error?: string
	result?: SteamSyncResult
}

export const isSteamSyncActive = (job: SteamSyncJob | null): boolean => job?.state === 'queued' || job?.state === 'running'

const validateSyncJob = (value: SteamSyncJob): SteamSyncJob => {
	if (
		!value ||
		typeof value !== 'object' ||
		typeof value.id !== 'string' ||
		!value.id ||
		!['queued', 'running', 'completed', 'failed', 'interrupted'].includes(value.state) ||
		![value.totalGames, value.processedGames, value.gamesUpdated, value.achievementsUpdated, value.failedGames, value.warningCount].every(
			(count) => Number.isInteger(count) && count >= 0
		) ||
		value.processedGames > value.totalGames
	)
		throw new Error('Invalid Steam sync status response')
	if (value.infoCount !== undefined && (!Number.isInteger(value.infoCount) || value.infoCount < 0)) throw new Error('Invalid Steam sync status response')
	if (
		value.reasonCounts !== undefined &&
		(!value.reasonCounts ||
			typeof value.reasonCounts !== 'object' ||
			Array.isArray(value.reasonCounts) ||
			!Object.values(value.reasonCounts).every((count) => Number.isInteger(count) && count >= 0))
	)
		throw new Error('Invalid Steam sync status response')
	if (
		value.issues !== undefined &&
		(!Array.isArray(value.issues) ||
			!value.issues.every(
				(issue) =>
					issue &&
					Number.isInteger(issue.gameId) &&
					issue.gameId > 0 &&
					Number.isInteger(issue.steamAppId) &&
					typeof issue.gameName === 'string' &&
					typeof issue.code === 'string' &&
					['error', 'warning', 'info'].includes(issue.severity)
			))
	)
		throw new Error('Invalid Steam sync status response')
	return value
}

export interface SteamAchievement {
	apiName: string
	displayName: string
	description?: string
	achieved: boolean
	unlockTime?: string
	iconUrl?: string
	iconGrayUrl?: string
	hidden: boolean
	groupId?: number
	archived?: boolean
	globalPercent?: number
	progressCurrent?: number
	progressMin?: number
	progressMax?: number
}

export interface SteamAchievementSet {
	groupId: number
	displayName: string
	dlcAppId?: number
	archived: boolean
	isAchievable?: boolean
	isCompleted: boolean
	completedAt?: string
	totalAchievements: number
	unlockedAchievements: number
}

export interface SteamAchievementProgress {
	gameId: number
	source: 'none' | 'legacy' | 'sets'
	lastSynced?: string
	lastError?: string
	notice?: 'noPlayerData' | 'unreleased'
	isCompleted: boolean
	isFullyCompleted: boolean
	completionPreserved: boolean
	totalAchievements: number
	unlockedAchievements: number
	eligibleAchievementsTotal: number
	eligibleAchievementsUnlocked: number
	sets: SteamAchievementSet[]
	achievements: SteamAchievement[]
}

export interface SteamImportRequest {
	appIds?: number[]
	games?: SteamImportGameRequest[]
	createMissing: boolean
}

export interface SteamImportGameRequest {
	appId: number
	logoUrl?: string
	heroUrl?: string
	coverUrl?: string
}

export interface SteamMatchSuggestion {
	steamAppId: number
	steamName: string
	steamIconUrl?: string
	gdbGameId: number
	gdbGameName: string
	confidence: number
}

export interface SteamStoreSearchResult {
	appId: number
	name: string
	heroUrl?: string
	coverUrl?: string
	logoUrl?: string
	price?: string
	discountPercent?: number
	originalPrice?: string
	metascore?: number
}

export interface SteamDateSuggestion {
	reviewVersion?: number
	reviewTimeZone?: string
	updatedAt?: string
	observedLastPlayed?: string | null
	firstAchievementDate?: string | null
	lastAchievementDate?: string | null
	gameId: number
	gameName: string
	steamAppId: number
	steamName: string
	steamIconUrl?: string
	steamPlaytimeForever?: number
	currentStarted?: string
	currentFinished?: string
	proposedStarted?: string
	proposedFinished?: string
	startedSource: 'firstAchievement' | 'none' | string
	finishedSource: 'lastPlayed' | 'none' | string
	isFinishedConflict: boolean
	isFinishedSteamManaged: boolean
	notes: string[]
}

export interface SteamApplyDateSuggestionsResult {
	updated: number
	errors: string[]
	applied: Array<{ gameId: number; started?: string | null; finished?: string | null; updatedAt: string }>
	skipped: Array<{ gameId: number; reason: string }>
}

export interface SteamDateSelection {
	gameId: number
	started?: string
	finished?: string
	expectedUpdatedAt: string
}
export const steamDateReviewTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const calendarDay = (date: Date, timeZone: string): string | null => {
	try {
		const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
		return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)?.value).join('-')
	} catch {
		return null
	}
}
export const isSteamReferenceDate = (value: unknown, timeZone = steamDateReviewTimeZone()): value is string => {
	const today = calendarDay(new Date(), timeZone),
		earliest = calendarDay(new Date('2003-09-11T00:00:00Z'), timeZone)
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !today || !earliest || value < earliest || value > today) return false
	const time = Date.parse(`${value}T00:00:00Z`)
	return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}
const validDateReviewStamp = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value))

class SteamService {
	async getProfile(): Promise<SteamProfile> {
		return customFetch<SteamProfile>(base.profile)
	}

	async unlinkAccount(): Promise<void> {
		await customFetch(base.unlink, { method: 'DELETE' })
	}

	async linkManually(steamId: string): Promise<SteamProfile> {
		return customFetch<SteamProfile>(base.manualLink, {
			method: 'POST',
			body: { steamId },
		})
	}

	async getLibrary(): Promise<SteamLibraryGame[]> {
		return customFetch<SteamLibraryGame[]>(base.library)
	}

	async getWishlist(): Promise<SteamWishlistItem[]> {
		return customFetch<SteamWishlistItem[]>(base.wishlist)
	}

	/** Link schemes the API allows, besides https. An older API has no endpoint: only https is shown. */
	async getWishlistLinkSchemes(): Promise<string[]> {
		try {
			const schemes = await customFetch<string[]>(`${base.wishlist}/link-schemes`)
			if (!Array.isArray(schemes)) return ['https']
			const allowed = schemes
				.filter((scheme): scheme is string => typeof scheme === 'string')
				.map((scheme) => scheme.trim().toLowerCase())
				.filter(Boolean)
			return [...new Set(['https', ...allowed])]
		} catch {
			return ['https']
		}
	}

	/** External sources loaded by the API. An older API has no endpoint: the list simply stays empty. */
	async getWishlistSources(): Promise<SteamWishlistSource[]> {
		try {
			const sources = await customFetch<SteamWishlistSource[]>(`${base.wishlist}/sources`)
			if (!Array.isArray(sources)) return []
			return sources
				.filter((source) => source && typeof source.id === 'string' && typeof source.name === 'string' && source.name.trim().length > 0)
				.map((source) => ({
					id: source.id,
					name: source.name,
					skipsDlc: source.skipsDlc === true,
					badges: Array.isArray(source.badges)
						? source.badges
								.filter(
									(badge) =>
										badge &&
										typeof badge.id === 'string' &&
										typeof badge.labelEs === 'string' &&
										typeof badge.labelEn === 'string' &&
										(badge.tone === 'good' || badge.tone === 'caution' || badge.tone === 'bad')
								)
								.map((badge) => ({ id: badge.id, labelEs: badge.labelEs, labelEn: badge.labelEn, tone: badge.tone }))
						: [],
				}))
		} catch {
			return []
		}
	}

	async importWishlist(
		items: Array<{ appId: number; name: string; position: number }>,
		complete: boolean,
		steamId?: string,
		analysisCountry?: string
	): Promise<SteamWishlistImportResult> {
		return customFetch<SteamWishlistImportResult>(base.importWishlist, {
			method: 'POST',
			body: { items, complete, source: steamId ? 'steam-extension' : 'steam-browser', steamId, analysisCountry },
		})
	}

	async importWishlistFromSteam(): Promise<SteamWishlistImportResult> {
		return customFetch<SteamWishlistImportResult>(base.importWishlistFromSteam, { method: 'POST', timeout: 120000 })
	}

	/** Header art of the games that had none saved, by AppID. */
	async findWishlistArtwork(): Promise<Record<number, string>> {
		return customFetch<Record<number, string>>(`${base.wishlist}/artwork`, { method: 'POST', timeout: 120000 })
	}

	async setWishlistOwned(appId: number, owned: boolean): Promise<{ ownedAt: string | null }> {
		return customFetch(`${base.wishlist}/${appId}/owned`, { method: 'PUT', body: { owned } })
	}

	async setWishlistDecision(appId: number, decision: Omit<SteamWishlistDecision, 'decidedAt'> | null): Promise<{ decision: SteamWishlistDecision | null }> {
		return customFetch(`${base.wishlist}/${appId}/decision`, { method: 'PUT', body: decision ?? { action: null } })
	}

	async overrideWishlistSource(appId: number, country: string, provider: string, decision: string, sourceUrl?: string): Promise<void> {
		await customFetch(`${base.wishlist}/${appId}/source-override`, {
			method: 'PUT',
			body: { country, provider, decision, sourceUrl },
		})
	}

	async getWishlistPrices(country = 'ES'): Promise<SteamWishlistPrice[]> {
		return customFetch<SteamWishlistPrice[]>(`${base.wishlistPrices}?country=${encodeURIComponent(country)}`)
	}

	async getCurrentWishlistAnalysisJob(): Promise<SteamWishlistAnalysisJob | null> {
		const job = await customFetch<SteamWishlistAnalysisJob | null>(base.currentWishlistAnalysisJob)
		// ASP.NET returns 204 when there is no job; customFetch normalizes empty bodies to {}.
		if (!job?.id) return null
		if (!Array.isArray(job.items)) throw new Error('Invalid wishlist analysis job')
		return job
	}

	async getWishlistObservations(country: string): Promise<SteamWishlistAnalysisItem[]> {
		return customFetch<SteamWishlistAnalysisItem[]>(`${base.wishlist}/observations`, { params: { country } })
	}

	async startWishlistAnalysis(country = 'ES', browserSources = false, appId?: number | number[]): Promise<SteamWishlistAnalysisJob> {
		return customFetch<SteamWishlistAnalysisJob>(base.wishlistAnalysisJobs, {
			method: 'POST',
			body: { clientRequestId: crypto.randomUUID(), country, browserSources, ...(Array.isArray(appId) ? { appIds: appId } : { appId }) },
		})
	}

	async pairWishlistBrowser(): Promise<string> {
		const route = `${base.wishlist}/browser`
		const { token } = await customFetch<{ token: string }>(`${route}/pair`, { method: 'POST' })
		return JSON.stringify({ endpoint: new URL(`${environment.baseUrl.replace(/\/$/, '')}${route}`, window.location.origin), token, frontendOrigin: window.location.origin })
	}

	async startDealForgeSession(challenge: string): Promise<{ code: string; endpoint: string }> {
		const route = `${base.wishlist}/browser`
		const { code } = await customFetch<{ code: string }>(`${route}/pair/start`, { method: 'POST', body: { challenge } })
		const endpoint = new URL(`${environment.baseUrl.replace(/\/$/, '')}${route}`, window.location.origin)
		return { code, endpoint: endpoint.href }
	}

	async cancelWishlistAnalysis(jobId: string): Promise<SteamWishlistAnalysisJob> {
		return customFetch<SteamWishlistAnalysisJob>(base.wishlistAnalysisJob(jobId), { method: 'DELETE' })
	}

	async importGames(request: SteamImportRequest): Promise<SteamImportResult> {
		return customFetch<SteamImportResult>(base.import, {
			method: 'POST',
			body: request,
		}).then(collectionChanged)
	}

	async syncAll(): Promise<SteamSyncResult> {
		return customFetch<SteamSyncResult>(base.syncAll, { method: 'POST' }).then(collectionChanged)
	}

	async syncGame(gameId: number): Promise<SteamSyncResult> {
		return customFetch<SteamSyncResult>(base.syncGame(gameId), { method: 'POST' }).then(collectionChanged)
	}

	async getLinkUrl(): Promise<{ url: string }> {
		const frontendUrl = encodeURIComponent(window.location.origin)
		return customFetch<{ url: string }>(`${base.linkUrl}?frontend_url=${frontendUrl}`)
	}

	async linkGame(appId: number, gameId: number): Promise<void> {
		await customFetch(base.linkGame, {
			method: 'POST',
			body: { appId, gameId },
		}).then(collectionChanged)
	}

	async getMatchSuggestions(): Promise<SteamMatchSuggestion[]> {
		return customFetch<SteamMatchSuggestion[]>(base.matchSuggestions)
	}

	async getStoreMatchSuggestions(): Promise<SteamMatchSuggestion[]> {
		return customFetch<SteamMatchSuggestion[]>(base.storeMatchSuggestions)
	}

	async getDateSuggestions(options: { gameId?: number; includeStarted?: boolean; timeZone?: string; signal?: AbortSignal } = {}): Promise<SteamDateSuggestion[]> {
		const { signal, ...params } = options
		const timeZone = params.timeZone ?? steamDateReviewTimeZone()
		if (timeZone.length > 100 || !calendarDay(new Date(), timeZone)) throw new Error('Invalid date review time zone')
		const rows = await customFetch<SteamDateSuggestion[]>(base.dateSuggestions, {
			params: { ...params, reviewVersion: 2, timeZone },
			signal,
		})
		if (
			!Array.isArray(rows) ||
			rows.length > 5000 ||
			rows.some(
				(row) =>
					!row ||
					!Number.isSafeInteger(row.gameId) ||
					row.gameId <= 0 ||
					typeof row.gameName !== 'string' ||
					typeof row.steamName !== 'string' ||
					(options.gameId !== undefined && row.gameId !== options.gameId) ||
					!Array.isArray(row.notes) ||
					[row.proposedStarted, row.proposedFinished].some((date) => date != null && !isSteamReferenceDate(date, timeZone))
			)
		)
			throw new Error('Invalid date review response')
		if (new Set(rows.map((row) => row.gameId)).size !== rows.length) throw new Error('Invalid date review response')
		return rows
	}

	async applyDateSuggestions(suggestions: SteamDateSelection[], signal?: AbortSignal, timeZone = steamDateReviewTimeZone()): Promise<SteamApplyDateSuggestionsResult> {
		this.validateDateSelection(suggestions, timeZone)
		const result = await customFetch<SteamApplyDateSuggestionsResult>(base.applyDateSuggestions, {
			method: 'POST',
			body: { suggestions, timeZone },
			signal,
		})
		const requested = new Map(suggestions.map((row) => [row.gameId, row]))
		if (
			!result ||
			!Number.isSafeInteger(result.updated) ||
			result.updated < 0 ||
			!Array.isArray(result.errors) ||
			!Array.isArray(result.applied) ||
			!Array.isArray(result.skipped) ||
			result.updated !== result.applied.length ||
			result.applied.some(
				(row) =>
					!row ||
					!requested.has(row.gameId) ||
					!validDateReviewStamp(row.updatedAt) ||
					(!row.started && !row.finished) ||
					(row.started != null && row.started !== requested.get(row.gameId)?.started) ||
					(row.finished != null && row.finished !== requested.get(row.gameId)?.finished)
			) ||
			result.skipped.some((row) => !row || !requested.has(row.gameId) || typeof row.reason !== 'string') ||
			new Set([...result.applied, ...result.skipped].map((row) => row.gameId)).size !== result.applied.length + result.skipped.length ||
			result.applied.length + result.skipped.length !== requested.size
		)
			throw new Error('Invalid date save receipt')
		return collectionChanged(result)
	}

	async dismissDateSuggestions(suggestions: SteamDateSelection[], signal?: AbortSignal, timeZone = steamDateReviewTimeZone()): Promise<{ dismissed: number }> {
		this.validateDateSelection(suggestions, timeZone)
		return customFetch<{ dismissed: number }>(base.dismissDateSuggestions, {
			method: 'POST',
			body: { suggestions, timeZone },
			signal,
		})
	}

	private validateDateSelection(suggestions: SteamDateSelection[], timeZone: string) {
		if (
			!Array.isArray(suggestions) ||
			suggestions.length === 0 ||
			suggestions.length > 1000 ||
			suggestions.some(
				(row) =>
					!row ||
					!Number.isSafeInteger(row.gameId) ||
					row.gameId <= 0 ||
					!validDateReviewStamp(row.expectedUpdatedAt) ||
					(!row.started && !row.finished) ||
					[row.started, row.finished].some((date) => date !== undefined && !isSteamReferenceDate(date, timeZone))
			) ||
			new Set(suggestions.map((row) => row.gameId)).size !== suggestions.length
		)
			throw new Error('Invalid date review selection')
	}

	async dismissMatchSuggestions(suggestions: Array<{ steamAppId: number; gdbGameId: number }>): Promise<void> {
		await customFetch(base.dismissMatchSuggestions, {
			method: 'POST',
			body: { suggestions },
		})
	}

	async searchStore(query: string, signal?: AbortSignal): Promise<SteamStoreSearchResult[]> {
		const url = `${base.storeSearch}?q=${encodeURIComponent(query)}`
		return signal ? customFetch<SteamStoreSearchResult[]>(url, { signal }) : customFetch<SteamStoreSearchResult[]>(url)
	}

	async addStoreGame(appId: number, assets?: { logoUrl?: string; heroUrl?: string; coverUrl?: string; wishlistStatusId?: number }): Promise<SteamImportedGame> {
		return customFetch<SteamImportedGame>(base.storeAdd, {
			method: 'POST',
			body: { appId, ...assets },
		}).then(collectionChanged)
	}

	async startSyncJob(signal?: AbortSignal): Promise<SteamSyncJob> {
		return validateSyncJob(await customFetch<SteamSyncJob>(base.syncJobs, { method: 'POST', signal, timeout: 15000 }))
	}

	async getCurrentSyncJob(signal?: AbortSignal): Promise<SteamSyncJob | null> {
		const response = await customFetch<{ job?: SteamSyncJob }>(base.currentSyncJob, { signal, timeout: 15000 })
		if (!response || typeof response !== 'object') throw new Error('Invalid Steam sync status response')
		return response.job ? validateSyncJob(response.job) : null
	}

	async getSyncJob(id: string, signal?: AbortSignal): Promise<SteamSyncJob> {
		return validateSyncJob(await customFetch<SteamSyncJob>(base.syncJob(id), { signal, timeout: 15000 }))
	}

	async getAchievementProgress(gameId: number, signal?: AbortSignal): Promise<SteamAchievementProgress> {
		return customFetch<SteamAchievementProgress>(base.achievementProgress(gameId), { signal })
	}

	/** SteamDB's rating, calculated from Steam's reviews. Null when the game has too few of them. */
	async getSteamDbRating(appId: number, signal?: AbortSignal): Promise<{ rating: number | null; reviewCount: number }> {
		return customFetch(base.steamDbRating(appId), { signal, timeout: 15000 })
	}

	async getAppArtwork(appId: number, signal?: AbortSignal, role?: GameArtworkRole): Promise<SteamArtwork> {
		if (!Number.isSafeInteger(appId) || appId <= 0 || appId > 2147483647) throw new RangeError('Invalid Steam App ID')
		const result = await customFetch<SteamArtwork>(base.appArtwork(appId), { signal, timeout: 15000, ...(role ? { params: { role } } : {}) })
		if (
			!result ||
			typeof result !== 'object' ||
			Array.isArray(result) ||
			(['logoUrl', 'heroUrl', 'coverUrl'] as const).some((key) => {
				const value = result[key]
				return value != null && typeof value !== 'string'
			})
		)
			throw new Error('Invalid artwork response')
		const options = result.heroOptions
		if (
			options != null &&
			(!Array.isArray(options) ||
				options.length !== 2 ||
				!options.every((option, index) => option && option.kind === (index === 0 ? 'store' : 'panorama') && typeof option.url === 'string'))
		)
			throw new Error('Invalid artwork response')
		return result
	}
}

export const steamService = new SteamService()
