import type { SteamWishlistAnalysisItem, SteamWishlistAnalysisJob } from '@/services/SteamService/SteamService'

export const ACTIVE = ['queued', 'running', 'waiting', 'waitingBrowser', 'cancelling']

/** Saved observations of the market, overlaid with what the latest job has checked since. */
export function mergeAnalysis(observations: { country: string; items: SteamWishlistAnalysisItem[] } | undefined, job: SteamWishlistAnalysisJob | null, country: string) {
	const analysis = Object.fromEntries((observations?.country === country ? observations.items : []).map((item) => [item.appId, item]))
	if (job?.country === country)
		for (const item of job.items) {
			const previous = analysis[item.appId]
			const currentSources = Object.fromEntries(
				Object.entries(item.sources ?? {}).filter(
					// What was known stays on screen until its new check arrives.
					([provider, source]) =>
						source.status !== 'cancelled' && (source.status !== 'pending' || (ACTIVE.includes(job.state) && !previous?.sources?.[provider as keyof typeof previous.sources]))
				)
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
			const freshArchivedCatalog = currentSources.archivedcatalog
			const savedArchivedCatalog = previous?.sources?.archivedcatalog
			if (
				freshArchivedCatalog?.status === 'ok' &&
				savedArchivedCatalog?.status === 'ok' &&
				!freshArchivedCatalog.archiveDetails &&
				savedArchivedCatalog.archiveDetails &&
				freshArchivedCatalog.sourceUrl === savedArchivedCatalog.sourceUrl &&
				((['standard', 'without'].includes(freshArchivedCatalog.variant ?? '') && ['standard', 'without'].includes(savedArchivedCatalog.variant ?? '')) ||
					freshArchivedCatalog.variant === savedArchivedCatalog.variant)
			) {
				currentSources.archivedcatalog = { ...freshArchivedCatalog, catalogSource: savedArchivedCatalog.catalogSource, archiveDetails: savedArchivedCatalog.archiveDetails }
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
