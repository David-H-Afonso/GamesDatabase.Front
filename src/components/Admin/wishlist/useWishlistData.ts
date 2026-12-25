import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService, type SteamWishlistAnalysisJob, type SteamWishlistAnalysisItem, type SteamWishlistItem, type SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { ACTIVE, mergeAnalysis } from './mergeAnalysis'

/** Saved list, prices and analysis of one market, and the job that updates them. */
export function useWishlistData() {
	const { t } = useTranslation()
	const [items, setItems] = useState<SteamWishlistItem[]>([])
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState('')
	const [prices, setPrices] = useState<Record<number, SteamWishlistPrice>>({})
	const [job, setJob] = useState<SteamWishlistAnalysisJob | null>(null)
	const [observations, setObservations] = useState<{ country: string; items: SteamWishlistAnalysisItem[] }>()
	const [startingAnalysis, setStartingAnalysis] = useState(false)
	const [country, setCountry] = useState('ES')
	const [browserSources, setBrowserSources] = useState(true)
	const analysis = mergeAnalysis(observations, job, country)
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
