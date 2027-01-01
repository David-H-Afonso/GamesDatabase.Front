import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	steamService,
	type SteamWishlistAnalysisJob,
	type SteamWishlistAnalysisItem,
	type SteamWishlistItem,
	type SteamWishlistPrice,
	type SteamWishlistSource,
} from '@/services/SteamService/SteamService'
import { decisionBasis, decisionHolds } from './decision'
import { ACTIVE, mergeAnalysis } from './mergeAnalysis'

/** Saved list, prices and analysis of one market, and the job that updates them. */
export function useWishlistData() {
	const { t } = useTranslation()
	const [allItems, setItems] = useState<SteamWishlistItem[]>([])
	const [sources, setSources] = useState<SteamWishlistSource[]>([])
	const [linkSchemes, setLinkSchemes] = useState<string[]>(['https'])
	const [sourcesLoaded, setSourcesLoaded] = useState(false)
	const [showOwned, setShowOwned] = useState(false)
	const artworkAsked = useRef(false)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState('')
	const [prices, setPrices] = useState<Record<number, SteamWishlistPrice>>({})
	const [job, setJob] = useState<SteamWishlistAnalysisJob | null>(null)
	const [observations, setObservations] = useState<{ country: string; items: SteamWishlistAnalysisItem[] }>()
	const [startingAnalysis, setStartingAnalysis] = useState(false)
	const [country, setCountry] = useState('ES')
	const [browserSources, setBrowserSources] = useState(true)
	const ownedCount = allItems.filter((item) => item.ownedAt).length
	const items = allItems.filter((item) => !!item.ownedAt === (showOwned && ownedCount > 0))
	const analysis = mergeAnalysis(observations, job, country)
	for (const item of allItems) {
		const previous = analysis[item.appId]
		if (!previous && !sources.length) continue
		// Only sources that the API says are loaded (plus AllKeyShop) are shown.
		const known = Object.fromEntries(
			Object.entries(previous?.sources ?? {}).filter(([id]) => id === 'akp' || sources.some((source) => source.id === id))
		)
		for (const source of sources) known[source.id] ??= { status: 'unknown', reason: 'unchecked' }
		analysis[item.appId] = { ...(previous ?? { appId: item.appId, name: item.name, status: 'pending', attempts: 0 }), sources: known }
	}
	for (const { appId, name, decision } of allItems)
		if (decision?.country === country) analysis[appId] = { ...(analysis[appId] ?? { appId, name, status: 'pending', attempts: 0 }), decision }
	const active = !!job && ACTIVE.includes(job.state)
	const combined = !!job?.items.some((item) => item.sources)
	const changeCountry = (next: string) => {
		setCountry(next)
		setPrices({})
	}

	const refresh = async () => {
		setLoading(true)
		setError('')
		try {
			const [wishlist, latestPrices, currentJob, history] = await Promise.all([
				steamService.getWishlist(),
				steamService.getWishlistPrices(country),
				steamService.getCurrentWishlistAnalysisJob(),
				steamService.getWishlistObservations(country),
			])
			setItems(wishlist)
			setPrices(Object.fromEntries(latestPrices.map((price) => [price.appId, price])))
			setJob(currentJob)
			setObservations({ country, items: history })
		} catch {
			setError(t('admin.steam.wishlist.loadError'))
		} finally {
			setLoading(false)
		}
	}

	const update = (appId: number, change: Partial<SteamWishlistItem>) => setItems((current) => current.map((item) => (item.appId === appId ? { ...item, ...change } : item)))

	/** Hides a game that is already owned, or brings it back. */
	const setOwned = async (appId: number, owned: boolean) => {
		const saved = await steamService.setWishlistOwned(appId, owned)
		update(appId, { ownedAt: saved.ownedAt })
	}

	/** Saves the recommendation chosen by hand with today's prices; null goes back to the calculated one. */
	const mark = async (appId: number, action: string | null) => {
		const saved = await steamService.setWishlistDecision(appId, action ? { action, country, ...decisionBasis(prices[appId], analysis[appId]) } : null)
		update(appId, { decision: saved.decision })
	}

	const startAnalysis = async (appId?: number | number[]) => {
		if (startingAnalysis || active || !items.length) return
		setStartingAnalysis(true)
		setError('')
		try {
			setJob(await steamService.startWishlistAnalysis(country, browserSources, appId))
			if (browserSources) window.postMessage('dealforge:analysis-started', window.location.origin)
		} catch {
			setError(t('admin.steam.wishlist.analysisStartError'))
		} finally {
			setStartingAnalysis(false)
		}
	}

	const cancelAnalysis = async () => {
		if (!job || job.cancelRequested) return
		try {
			setJob(await steamService.cancelWishlistAnalysis(job.id))
		} catch {
			setError(t('admin.steam.wishlist.analysisCancelError'))
		}
	}

	useEffect(() => {
		void refresh()
	}, [country])

	// Steam moved the art of newer games to addresses that only it knows: asked once, then saved.
	useEffect(() => {
		if (artworkAsked.current || !allItems.some((item) => item.headerImageUrl == null)) return
		artworkAsked.current = true
		steamService.findWishlistArtwork().then(
			(found) => setItems((current) => current.map((item) => (found[item.appId] === undefined ? item : { ...item, headerImageUrl: found[item.appId] }))),
			() => undefined
		)
	}, [allItems])

	// A price or availability changed: that choice is over, and it must not come back if the price goes up again.
	useEffect(() => {
		if (active || loading || !sourcesLoaded) return
		for (const { appId, decision } of allItems) {
			if (decision?.country !== country || decisionHolds(decision, prices[appId], analysis[appId])) continue
			update(appId, { decision: null })
			void steamService.setWishlistDecision(appId, null).catch(() => undefined)
		}
	}, [active, loading, sourcesLoaded, allItems, prices, observations, job])

	useEffect(() => {
		let cancelled = false
		const request = (() => {
			try {
				return typeof steamService.getWishlistSources === 'function' ? Promise.resolve(steamService.getWishlistSources()) : Promise.resolve([])
			} catch {
				return Promise.resolve([])
			}
		})().then(
			(result) => (Array.isArray(result) ? result : []),
			() => []
		)
		const schemes = (() => {
			try {
				return typeof steamService.getWishlistLinkSchemes === 'function' ? Promise.resolve(steamService.getWishlistLinkSchemes()) : Promise.resolve(['https'])
			} catch {
				return Promise.resolve(['https'])
			}
		})().then(
			(result) => {
				const allowed = Array.isArray(result)
					? result.filter((scheme): scheme is string => typeof scheme === 'string').map((scheme) => scheme.trim().toLowerCase()).filter(Boolean)
					: []
				return [...new Set(['https', ...allowed])]
			},
			() => ['https']
		)
		void request.then((result) => {
			if (cancelled) return
			setSources(result)
			setSourcesLoaded(true)
		})
		void schemes.then((allowed) => {
			if (cancelled) return
			setLinkSchemes(allowed)
		})
		return () => {
			cancelled = true
		}
	}, [])

	useEffect(() => {
		if (!job || !ACTIVE.includes(job.state)) return
		let cancelled = false
		let timeout: number | undefined
		const poll = async () => {
			try {
				const [updatedJob, latestPrices] = await Promise.all([steamService.getCurrentWishlistAnalysisJob(), steamService.getWishlistPrices(country)])
				if (cancelled) return
				if (updatedJob && ACTIVE.includes(updatedJob.state)) {
					timeout = window.setTimeout(() => void poll(), 1500)
				} else {
					const history = await steamService.getWishlistObservations(country)
					if (cancelled) return
					setObservations({ country, items: history })
				}
				setJob(updatedJob)
				setPrices(Object.fromEntries(latestPrices.map((price) => [price.appId, price])))
			} catch {
				if (!cancelled) timeout = window.setTimeout(() => void poll(), 3000)
			}
		}
		timeout = window.setTimeout(() => void poll(), 1000)
		return () => {
			cancelled = true
			if (timeout !== undefined) window.clearTimeout(timeout)
		}
	}, [country, job?.id, job?.state])

	return {
		items,
		sources,
		linkSchemes,
		allItems,
		ownedCount,
		showOwned: showOwned && ownedCount > 0,
		setShowOwned,
		setOwned,
		mark,
		setItems,
		loading,
		error,
		setError,
		prices,
		analysis,
		job,
		active,
		combined,
		country,
		changeCountry,
		browserSources,
		setBrowserSources,
		startingAnalysis,
		refresh,
		startAnalysis,
		cancelAnalysis,
	}
}

export type WishlistData = ReturnType<typeof useWishlistData>
