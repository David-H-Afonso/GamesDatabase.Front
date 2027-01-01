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

/** Price region and when the prices were last checked. */
export function WishlistStatus({ data, onMarketChange }: { data: WishlistData; onMarketChange: (country: string) => void }) {
	const { t, i18n } = useTranslation()
	const { job, active, country } = data
	return (
		<div className='wl-status'>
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
			{job && !active && (
				<div className='wl-job' role='status' data-state={job.state}>
					{job.state !== 'completed' && (
						<span className='wl-job__state' title={t(`admin.steam.wishlist.jobStates.${job.state}`)}>
							{t(job.state === 'completedPartial' ? 'admin.steam.wishlist.partialCheck' : `admin.steam.wishlist.jobStates.${job.state}`)}
						</span>
					)}
					{job.state !== 'cancelled' && <span>{t('admin.steam.wishlist.lastAnalysis', { date: formatDay(job.updatedAt, i18n.language), count: job.total })}</span>}
				</div>
			)}
		</div>
	)
}

/** The analysis in progress, on a line of its own so that the title and its buttons stay where they are. */
export function WishlistProgress({ data }: { data: WishlistData }) {
	const { t } = useTranslation()
	const { items, job, active, cancelAnalysis } = data
	if (!job || !active) return null
	const checks = job.items.flatMap((item) => Object.values(item.sources ?? {})).filter((source) => source !== undefined)
	const done = job.processed + checks.filter((source) => source.status !== 'pending').length
	const total = job.total + checks.length
	const current = job.currentAppId ? (items.find((item) => item.appId === job.currentAppId)?.name ?? `AppID ${job.currentAppId}`) : undefined
	return (
		<div className='wl-progress'>
			<div className='wl-progress__info'>
				<span className='wl-progress__state' role='status'>
					{t(`admin.steam.wishlist.jobStates.${job.state}`)}
				</span>
				{current && <span className='wl-progress__current'>{current}</span>}
			</div>
			<button type='button' className='gdb-text-button' disabled={job.cancelRequested} onClick={() => void cancelAnalysis()}>
				{t(`admin.steam.wishlist.${job.cancelRequested ? 'cancelling' : job.state === 'waitingBrowser' ? 'finishAnalysis' : 'cancelAnalysis'}`)}
			</button>
			{total > 0 && (
				<div className='wl-progress__meter'>
					<progress aria-label={t('admin.steam.wishlist.analysisTitle')} value={done} max={total} />
					<span>{t('admin.steam.wishlist.percent', { value: Math.min(100, Math.floor((done / total) * 100)) })}</span>
				</div>
			)}
		</div>
	)
}
