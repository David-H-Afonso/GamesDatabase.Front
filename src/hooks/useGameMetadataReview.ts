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
	suggestsEmptyField,
	type MetadataImageChoices,
	type MetadataSearch,
} from '@/utils/gameMetadataReview'

export type MetadataReviewError = 'lookup' | 'limit' | 'save' | 'conflict' | 'keep' | null
const legacyReviewLifetimeSeconds = 600

/** One automatic lookup, one signed review and one save. Nothing is written before `save`. */
export const useGameMetadataReview = (game: Game, { jobId, onSaved }: { jobId?: string; onSaved: () => void }) => {
	const [preview, setPreview] = useState<MetadataPreview | null>(null)
	const [facts, setFacts] = useState<MetadataField[]>([])
	const [images, setImages] = useState<MetadataImageChoices>({})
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

	const lookup = useCallback(
		async (next: MetadataSearch, options: { keep?: { facts: MetadataCandidate[]; images: MetadataImageChoices }; refresh?: boolean; wordmarks?: boolean } = {}) => {
			if (active.current === 'save') return
			request.current?.abort()
			const controller = new AbortController()
			request.current = controller
			active.current = 'lookup'
			setPhase(options.keep ? 'refresh' : 'lookup')
			setError(null)
			const { name, ...identity } = next
			try {
				const result = await previewGameMetadata(
					game.id,
					{
						reviewVersion: 2,
						unified: true,
						overwrite: true,
						includeArtwork: true,
						includeDurations: true,
						includeCritic: true,
						artworkProvider: 'all',
						...(name !== game.name ? { searchName: name } : {}),
						...identity,
						...(options.wordmarks ? { includeArtworkWordmarks: true } : {}),
						...(options.refresh ? { refresh: true } : {}),
					},
					controller.signal
				)
				if (controller.signal.aborted) return
				const roles = metadataArtworkRoles.map((role) => [role, artworkChoices(result, role)] as const)
				setImages(
					Object.fromEntries(
						roles.flatMap(([role, choices]) => {
							const kept = options.keep?.images[role]
							const assetId = options.keep ? choices.find((choice) => choice.assetId === kept)?.assetId : game[role] ? undefined : choices[0]?.assetId
							return assetId === undefined ? [] : [[role, assetId]]
						})
					)
				)
				setFacts(
					result.fields
						.filter((field) => !isArtworkField(field.field))
						.filter((field) => (options.keep ? options.keep.facts.some((previous) => sameSuggestion(previous, field)) : suggestsEmptyField(field)))
						.map((field) => field.field)
				)
				deadline.current = result.token ? Date.now() + (result.reviewExpiresInSeconds ?? legacyReviewLifetimeSeconds) * 1000 : null
				setPreview(result)
				setSearch(next)
				setWordmarks(options.wordmarks === true)
				setExpiredToken(null)
				setRefreshed(options.refresh === true && options.keep !== undefined)
			} catch (reason) {
				if (!controller.signal.aborted) setError((reason as { status?: number } | null)?.status === 429 ? 'limit' : 'lookup')
			} finally {
				if (request.current === controller) {
					active.current = null
					setPhase(null)
				}
			}
		},
		[game]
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
		const controller = new AbortController()
		request.current = controller
		setPhase('save')
		setError(null)
		try {
			await work(controller.signal)
		} catch (reason) {
			if (!controller.signal.aborted) failed(reason as { status?: number; code?: string } | null | undefined)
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
		request.current?.abort()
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
		phase,
		error,
		expired,
		refreshed,
		search,
		wordmarks,
		facts,
		images,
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
		refreshReview: () => lookup(search, { keep: kept(), wordmarks, refresh: true }),
		toggleFact: (field: MetadataField, checked: boolean) => setFacts((current) => (checked ? [...new Set([...current, field])] : current.filter((item) => item !== field))),
		chooseImage: (role: MetadataArtworkRole, option?: MetadataArtworkOption) => setImages((current) => ({ ...current, [role]: option?.assetId })),
		save,
		keepAsIs,
		isSaving: () => active.current === 'save',
	}
}
