import type { SteamWishlistAnalysisItem, SteamWishlistAnalysisJob } from '@/services/SteamService/SteamService'

export const ACTIVE = ['queued', 'running', 'waiting', 'waitingBrowser', 'cancelling']

/** Saved observations of the market, overlaid with what the latest job has checked since. */
export function mergeAnalysis(observations: { country: string; items: SteamWishlistAnalysisItem[] } | undefined, job: SteamWishlistAnalysisJob | null, country: string) {
	const analysis = Object.fromEntries((observations?.country === country ? observations.items : []).map((item) => [item.appId, item]))
	if (job?.country === country)
		for (const item of job.items) {
			const previous = analysis[item.appId]
			const currentSources = Object.fromEntries(
				Object.entries(item.sources ?? {}).filter(([, source]) => source.status !== 'cancelled' && (source.status !== 'pending' || ACTIVE.includes(job.state)))
			)
			for (const [provider, source] of Object.entries(previous?.sources ?? {})) {
				if (source.correctionSource === 'manual') currentSources[provider] = source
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
			const freshFitGirl = currentSources.fitgirl
			const savedFitGirl = previous?.sources?.fitgirl
			if (
				freshFitGirl?.status === 'ok' &&
				savedFitGirl?.status === 'ok' &&
				!freshFitGirl.repackDetails &&
				savedFitGirl.repackDetails &&
				freshFitGirl.sourceUrl === savedFitGirl.sourceUrl &&
				((['standard', 'without'].includes(freshFitGirl.hypervisor ?? '') && ['standard', 'without'].includes(savedFitGirl.hypervisor ?? '')) ||
					freshFitGirl.hypervisor === savedFitGirl.hypervisor)
			) {
				currentSources.fitgirl = { ...freshFitGirl, catalogSource: savedFitGirl.catalogSource, repackDetails: savedFitGirl.repackDetails }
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
