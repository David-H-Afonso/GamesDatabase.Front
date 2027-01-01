import type { SteamWishlistAnalysisItem, SteamWishlistAnalysisJob, SteamWishlistBrowserObservation } from '@/services/SteamService/SteamService'

export const ACTIVE = ['queued', 'running', 'waiting', 'waitingBrowser', 'cancelling']

/** Saved observations of the market, overlaid with what the latest job has checked since. */
export function mergeAnalysis(observations: { country: string; items: SteamWishlistAnalysisItem[] } | undefined, job: SteamWishlistAnalysisJob | null, country: string) {
	const analysis = Object.fromEntries((observations?.country === country ? observations.items : []).map((item) => [item.appId, item]))
	if (job?.country === country)
		for (const item of job.items) {
			const previous = analysis[item.appId]
			const currentSources: Record<string, SteamWishlistBrowserObservation> = {}
			for (const [provider, source] of Object.entries(item.sources ?? {})) {
				if (!source || source.status === 'cancelled') continue
				// What was known stays on screen until its new check arrives.
				if (source.status === 'pending' && !(ACTIVE.includes(job.state) && !previous?.sources?.[provider])) continue
				currentSources[provider] = source
			}
			for (const [provider, source] of Object.entries(previous?.sources ?? {})) {
				if (source?.correctionSource === 'manual') currentSources[provider] = source
			}
			const freshAkp = currentSources.akp
			const savedAkp = previous?.sources?.akp
			const priorAkp = savedAkp?.status === 'ok' ? savedAkp : savedAkp?.previous
			if (
				freshAkp &&
				['unavailable', 'blocked', 'skipped'].includes(freshAkp.status) &&
				!freshAkp.previous &&
				priorAkp?.status === 'ok' &&
				priorAkp.checkedAt &&
				freshAkp.checkedAt &&
				Date.parse(priorAkp.checkedAt) <= Date.parse(freshAkp.checkedAt)
			) {
				currentSources.akp = { ...freshAkp, previous: priorAkp }
			}
			analysis[item.appId] = {
				...item,
				isDlc: item.isDlc ?? previous?.isDlc,
				onlineHeavy: item.onlineHeavy ?? previous?.onlineHeavy,
				keyPrices: item.keyPrices ?? previous?.keyPrices,
				sources: { ...previous?.sources, ...currentSources },
			}
		}
	return analysis
}
