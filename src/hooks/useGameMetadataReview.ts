import { useCallback, useEffect, useRef, useState } from 'react'
import type { Game } from '@/models/api/Game'
import type { MetadataArtworkOption, MetadataArtworkRole, MetadataCandidate, MetadataField, MetadataGameCandidate, MetadataPreview } from '@/models/api/GameMetadata'
import { applyGameMetadata, previewGameMetadata } from '@/services/GamesService/GameMetadataService'
import { applyMetadataJobReview, keepMetadataJobItem } from '@/services/GamesService/MetadataAutofillJobService'
import { confirmedMetadataReceipt } from '@/utils/gameMetadataReceipts'
import {
	artworkChoices,
	gameCandidates,
	isArtworkField,
	metadataArtworkRoles,
	metadataSearchFor,
	sameSuggestion,
	startingImage,
	startsChecked,
	type MetadataFillMode,
	type MetadataImageChoices,
	type MetadataSearch,
} from '@/utils/gameMetadataReview'

export type MetadataReviewError = 'lookup' | 'limit' | 'save' | 'conflict' | 'keep' | null
const legacyReviewLifetimeSeconds = 600

/**
 * One automatic lookup, one signed review and one save. Nothing is written before `save`.
 * Facts arrive first and can be saved at once; images follow without blocking them.
 */
export const useGameMetadataReview = (game: Game, { jobId, onSaved }: { jobId?: string; onSaved: () => void }) => {
	const [preview, setPreview] = useState<MetadataPreview | null>(null)
	const [facts, setFacts] = useState<MetadataField[]>([])
	const [images, setImages] = useState<MetadataImageChoices>({})
	const [mode, setMode] = useState<MetadataFillMode>('missing')
	// Lookups already on their way use the mode chosen when they answer.
	const currentMode = useRef<MetadataFillMode>('missing')
	const [artwork, setArtwork] = useState<'loading' | 'failed' | null>(null)
	const [phase, setPhase] = useState<'lookup' | 'refresh' | 'save' | null>('lookup')
	const [error, setError] = useState<MetadataReviewError>(null)
	const [expiredToken, setExpiredToken] = useState<string | null>(null)
	const [refreshed, setRefreshed] = useState(false)
	const [search, setSearch] = useState<MetadataSearch>({ name: game.name })
	const [wordmarks, setWordmarks] = useState(false)
	const request = useRef<AbortController | null>(null)
	const active = useRef<'lookup' | 'save' | null>(null)
	const deadline = useRef<number | null>(null)
	const token = preview?.token
	const expired = Boolean(token && token === expiredToken)

	useEffect(() => {
		if (!token || deadline.current === null) return
		const timer = window.setTimeout(() => setExpiredToken(token), Math.max(0, deadline.current - Date.now()))
		return () => window.clearTimeout(timer)
	}, [token])

	const ask = useCallback(
		({ name, ...identity }: MetadataSearch, signal: AbortSignal, options: { includeArtwork: boolean; refresh?: boolean; wordmarks?: boolean }) =>
			previewGameMetadata(
				game.id,
				{
					reviewVersion: 2,
					unified: true,
					overwrite: true,
					includeArtwork: options.includeArtwork,
					includeDurations: true,
					includeCritic: true,
					artworkProvider: 'all',
					...(name !== game.name ? { searchName: name } : {}),
					...identity,
					...(options.wordmarks ? { includeArtworkWordmarks: true } : {}),
					...(options.refresh ? { refresh: true } : {}),
				},
				signal
			),
		[game]
	)
	const show = useCallback((result: MetadataPreview) => {
		deadline.current = result.token ? Date.now() + (result.reviewExpiresInSeconds ?? legacyReviewLifetimeSeconds) * 1000 : null
		setPreview(result)
		setExpiredToken(null)
	}, [])
	const chooseImages = useCallback(
		(result: MetadataPreview, kept?: MetadataImageChoices) =>
			setImages(
				Object.fromEntries(
					metadataArtworkRoles.flatMap((role) => {
						const option = kept ? artworkChoices(result, role).find((choice) => choice.assetId === kept[role]) : startingImage(result, role, game[role], currentMode.current)
						const assetId = option?.assetId
						return assetId === undefined ? [] : [[role, assetId]]
					})
				)
			),
		[game]
	)
	/** The server already has the facts of this search, so this only waits for the image catalogs. */
	const loadImages = useCallback(
		async (next: MetadataSearch, shown: MetadataCandidate[], controller: AbortController) => {
			setArtwork('loading')
			try {
				const result = await ask(next, controller.signal, { includeArtwork: true })
				if (controller.signal.aborted) return
				chooseImages(result)
				// What the user has checked or unchecked meanwhile stays, unless the suggestion itself is another one.
				setFacts((current) =>
					result.fields
						.filter((field) => !isArtworkField(field.field))
						.filter((field) => {
							const before = shown.find((item) => item.field === field.field)
							return before ? current.includes(field.field) && sameSuggestion(before, field) : startsChecked(field, currentMode.current)
						})
						.map((field) => field.field)
				)
				show(result)
				setArtwork(null)
			} catch {
				if (!controller.signal.aborted) setArtwork('failed')
			}
		},
		[ask, chooseImages, show]
	)
	const lookup = useCallback(
		async (next: MetadataSearch, options: { keep?: { facts: MetadataCandidate[]; images: MetadataImageChoices }; refresh?: boolean; wordmarks?: boolean } = {}) => {
			if (active.current === 'save') return
			request.current?.abort()
			const controller = new AbortController()
			request.current = controller
			active.current = 'lookup'
			setPhase(options.keep ? 'refresh' : 'lookup')
			setError(null)
			const factsFirst = !options.keep && !options.wordmarks
			try {
				const result = await ask(next, controller.signal, { includeArtwork: !factsFirst, refresh: options.refresh, wordmarks: options.wordmarks })
				if (controller.signal.aborted) return
				if (factsFirst) setImages({})
				else {
					chooseImages(result, options.keep?.images)
					setArtwork(null)
				}
				setFacts(
					result.fields
						.filter((field) => !isArtworkField(field.field))
						.filter((field) => (options.keep ? options.keep.facts.some((previous) => sameSuggestion(previous, field)) : startsChecked(field, currentMode.current)))
						.map((field) => field.field)
				)
				show(result)
				setSearch(next)
				setWordmarks(options.wordmarks === true)
				setRefreshed(options.refresh === true && options.keep !== undefined)
				if (factsFirst) void loadImages(next, result.fields, controller)
			} catch (reason) {
				if (controller.signal.aborted) return
				setError((reason as { status?: number } | null)?.status === 429 ? 'limit' : 'lookup')
				// The review on screen stays: images still on their way were cancelled by this lookup.
				setArtwork((current) => (current === 'loading' ? 'failed' : current))
			} finally {
				if (request.current === controller) {
					active.current = null
					setPhase(null)
				}
			}
		},
		[ask, chooseImages, loadImages, show]
	)
	const first = useRef(lookup)
	useEffect(() => {
		void first.current({ name: game.name })
		return () => request.current?.abort()
	}, [game.name])

	const kept = () => ({ facts: preview?.fields.filter((field) => facts.includes(field.field)) ?? [], images })
	const selectedCandidate = preview ? gameCandidates(preview).find((candidate) => candidate.selected) : undefined
	const selected = [...facts, ...metadataArtworkRoles.filter((role) => images[role] !== undefined)]

	const run = async (work: (signal: AbortSignal) => Promise<void>, failed: (reason: { status?: number; code?: string } | null | undefined) => void) => {
		active.current = 'save'
		request.current?.abort()
		const controller = new AbortController()
		request.current = controller
		setPhase('save')
		setError(null)
		try {
			await work(controller.signal)
		} catch (reason) {
			if (controller.signal.aborted) return
			failed(reason as { status?: number; code?: string } | null | undefined)
			setArtwork((current) => (current === 'loading' ? 'failed' : current))
		} finally {
			if (request.current === controller) {
				active.current = null
				setPhase(null)
			}
		}
	}
	const save = async () => {
		if (active.current || !preview?.token || !selected.length) return
		if (expired || (deadline.current !== null && deadline.current <= Date.now())) {
			setExpiredToken(preview.token)
			return
		}
		const reviewToken = preview.token
		const chosen = metadataArtworkRoles.flatMap((role) => {
			const option = images[role] === undefined ? undefined : artworkChoices(preview, role).find((item) => item.assetId === images[role])
			return option ? [option] : []
		})
		// A field without listed options has a single signed value and no asset to name.
		const assets = Object.fromEntries(chosen.filter((option) => option.assetId).map((option) => [option.role, option.assetId]))
		const expected = preview.fields
			.filter((field) => selected.includes(field.field))
			.map((field) => {
				const option = chosen.find((item) => item.role === field.field)
				return option ? { ...field, value: option.value, source: option.source, url: option.url } : field
			})
		await run(
			async (signal) => {
				const receipt = jobId
					? await applyMetadataJobReview(jobId, game.id, reviewToken, selected, signal, assets)
					: await applyGameMetadata(game.id, reviewToken, selected, signal, assets)
				if (!confirmedMetadataReceipt(receipt, game.id, expected)) throw new Error('Invalid metadata save receipt')
				if (!signal.aborted) onSaved()
			},
			(reason) => {
				if (reason?.code === 'metadataReviewExpired') setExpiredToken(reviewToken)
				else setError(reason?.status === 409 ? 'conflict' : 'save')
			}
		)
	}
	const keepAsIs = async () => {
		if (!jobId || active.current === 'save') return
		await run(
			async (signal) => {
				await keepMetadataJobItem(jobId, game.id, signal)
				if (!signal.aborted) onSaved()
			},
			() => setError('keep')
		)
	}
	return {
		preview,
		artwork,
		phase,
		error,
		expired,
		refreshed,
		search,
		wordmarks,
		facts,
		images,
		mode,
		setMode: (next: MetadataFillMode) => {
			currentMode.current = next
			setMode(next)
			if (!preview) return
			setFacts(preview.fields.filter((field) => !isArtworkField(field.field) && startsChecked(field, next)).map((field) => field.field))
			if (artwork === null) chooseImages(preview)
		},
		selected,
		selectedCandidate,
		searchTitle: (name: string) => lookup({ name }, { refresh: name === search.name && preview !== null && !search.steamAppId && !search.dekuDealsSlug }),
		choose: (candidate: MetadataGameCandidate) => lookup(metadataSearchFor(candidate, game.steamAppId)),
		chooseDekuDeals: (dekuDealsSlug: string) =>
			lookup(
				{
					...search,
					...(game.steamAppId || !selectedCandidate ? {} : { steamAppId: selectedCandidate.sources.find((source) => source.steamAppId)?.steamAppId }),
					dekuDealsSlug,
					confirmDekuDeals: true,
				},
				{ wordmarks }
			),
		showWordmarks: () => lookup(search, { keep: kept(), wordmarks: true }),
		retryImages: () => {
			if (active.current || !preview) return
			const controller = new AbortController()
			request.current = controller
			void loadImages(search, preview.fields, controller)
		},
		refreshReview: () => lookup(search, { keep: kept(), wordmarks, refresh: true }),
		toggleFact: (field: MetadataField, checked: boolean) => setFacts((current) => (checked ? [...new Set([...current, field])] : current.filter((item) => item !== field))),
		chooseImage: (role: MetadataArtworkRole, option?: MetadataArtworkOption) => setImages((current) => ({ ...current, [role]: option?.assetId })),
		save,
		keepAsIs,
		isSaving: () => active.current === 'save',
	}
}
