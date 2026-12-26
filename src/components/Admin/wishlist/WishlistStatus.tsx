import { useTranslation } from 'react-i18next'
import type { WishlistData } from './useWishlistData'
import { formatDay } from './wishlistFormat'

const MARKETS = [
	{ code: 'ES', label: 'spain' },
	{ code: 'US', label: 'unitedStates' },
	{ code: 'GB', label: 'unitedKingdom' },
	{ code: 'DE', label: 'germany' },
	{ code: 'FR', label: 'france' },
	{ code: 'JP', label: 'japan' },
] as const

/** Price region and what the analysis is doing, or when it last ran. */
export function WishlistStatus({ data, onMarketChange }: { data: WishlistData; onMarketChange: (country: string) => void }) {
	const { t, i18n } = useTranslation()
	const { items, job, active, combined, country, cancelAnalysis } = data
	const current = job?.currentAppId ? (items.find((item) => item.appId === job.currentAppId)?.name ?? `AppID ${job.currentAppId}`) : undefined
	return (
		<div className='wl-status'>
			<span>{t('admin.steam.wishlist.jobSummary', { count: items.length })}</span>
			<label>
				<span className='sr-only'>{t('admin.steam.wishlist.market')}</span>
				<select value={country} disabled={active} onChange={(event) => onMarketChange(event.target.value)}>
					{MARKETS.map((market) => (
						<option key={market.code} value={market.code}>
							{t(`admin.steam.wishlist.markets.${market.label}`)}
						</option>
					))}
				</select>
			</label>
			{job && (
				<div className='wl-job' role='status' data-state={job.state} data-active={active || undefined}>
					{(active || job.state !== 'completed') && <span className='wl-job__state'>{t(`admin.steam.wishlist.jobStates.${job.state}`)}</span>}
					{active && (
						<button type='button' className='gdb-text-button' disabled={job.cancelRequested} onClick={() => void cancelAnalysis()}>
							{t(`admin.steam.wishlist.${job.cancelRequested ? 'cancelling' : job.state === 'waitingBrowser' ? 'finishAnalysis' : 'cancelAnalysis'}`)}
						</button>
					)}
					{active ? (
						<>
							{job.total > 0 && <progress aria-label={t('admin.steam.wishlist.analysisTitle')} value={job.processed} max={job.total} />}
							<span>{t('admin.steam.wishlist.progress', { processed: job.processed, total: job.total, succeeded: job.succeeded, unknown: job.unknown })}</span>
							{combined && (
								<span>
									{t('admin.steam.wishlist.providerProgress', {
										count: job.items.flatMap((item) => Object.values(item.sources ?? {})).filter((source) => source.status !== 'pending').length,
										total: job.total * 2,
									})}
								</span>
							)}
							{current && <span>{t('admin.steam.wishlist.currentApp', { name: current })}</span>}
						</>
					) : (
						<span>{t('admin.steam.wishlist.lastAnalysis', { date: formatDay(job.updatedAt, i18n.language), count: job.total })}</span>
					)}
				</div>
			)}
		</div>
	)
}
