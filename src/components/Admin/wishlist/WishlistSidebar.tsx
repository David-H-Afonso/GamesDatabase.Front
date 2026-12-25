import { useTranslation } from 'react-i18next'
import type { useDealForge } from './useDealForge'
import type { WishlistData } from './useWishlistData'
import type { useWishlistImport } from './useWishlistImport'

const MARKETS = [
	{ code: 'ES', label: 'spain' },
	{ code: 'US', label: 'unitedStates' },
	{ code: 'GB', label: 'unitedKingdom' },
	{ code: 'DE', label: 'germany' },
	{ code: 'FR', label: 'france' },
	{ code: 'JP', label: 'japan' },
] as const

interface Props {
	data: WishlistData
	imports: ReturnType<typeof useWishlistImport>
	dealForge: ReturnType<typeof useDealForge>
	onMarketChange: (country: string) => void
}

/** Analysis, list update, DealForge connection, progress and the pending import. */
export function WishlistSidebar({ data, imports, dealForge, onMarketChange }: Props) {
	const { t } = useTranslation()
	const { items, loading, job, active, combined, country, browserSources, setBrowserSources, startingAnalysis, startAnalysis, cancelAnalysis } = data
	const { pending, saving, steamImporting, chooseFile, importItems, importFromSteam } = imports
	const { pairing, copyStatus, pairBrowser, copyPairing } = dealForge
	return (
		<aside className='steam-wishlist-sidebar' aria-labelledby='steam-wishlist-analysis-title'>
			<section className='steam-wishlist-card steam-wishlist-analysis' aria-labelledby='steam-wishlist-analysis-title'>
				<div className='steam-wishlist-analysis-options'>
					<h3 id='steam-wishlist-analysis-title'>{t('admin.steam.wishlist.analysisTitle')}</h3>
					<label className='steam-wishlist-choice'>
						<input type='checkbox' disabled={active} checked={browserSources} onChange={(event) => setBrowserSources(event.target.checked)} />{' '}
						{t('admin.steam.wishlist.browserSources')}
					</label>
				</div>
				<div className='steam-wishlist-actions'>
					<label className='steam-wishlist-field'>
						{t('admin.steam.wishlist.market')}
						<select value={country} disabled={active} onChange={(event) => onMarketChange(event.target.value)}>
							{MARKETS.map((market) => (
								<option key={market.code} value={market.code}>
									{t(`admin.steam.wishlist.markets.${market.label}`)} ({market.code})
								</option>
							))}
						</select>
					</label>
					<button className='btn btn-primary btn-sm' disabled={loading || !items.length || startingAnalysis || active} onClick={() => void startAnalysis()}>
						{startingAnalysis ? t('admin.steam.wishlist.analysisStarting') : t('admin.steam.wishlist.analyzeAll')}
					</button>
					{job && active && (
						<button className='btn btn-secondary btn-sm' disabled={job.cancelRequested} onClick={() => void cancelAnalysis()}>
							{job.cancelRequested ? t('admin.steam.wishlist.cancelling') : t('admin.steam.wishlist.cancelAnalysis')}
						</button>
					)}
				</div>
			</section>
			<div className='steam-wishlist-tools'>
				<details className='steam-wishlist-card' open={(!loading && !items.length) || undefined}>
					<summary>{t('admin.steam.wishlist.importTitle')}</summary>
					<div className='steam-wishlist-tool-body'>
						<p>{t('admin.steam.wishlist.help')}</p>
						<div className='steam-wishlist-actions'>
							<button className='btn btn-secondary btn-sm' disabled={steamImporting || loading || saving} onClick={() => void importFromSteam()}>
								{steamImporting ? t('admin.steam.wishlist.steamImporting') : t('admin.steam.wishlist.importFromSteam')}
							</button>
							<label className='steam-wishlist-upload btn btn-secondary btn-sm'>
								{t('admin.steam.wishlist.selectFile')}
								<input
									type='file'
									accept='application/json,.json'
									disabled={steamImporting || saving}
									onChange={(event) => {
										void chooseFile(event.target.files?.[0])
										event.target.value = ''
									}}
								/>
							</label>
						</div>
					</div>
				</details>
				{(browserSources || combined) && (
					<details className='steam-wishlist-card steam-wishlist-pair'>
						<summary>{t('admin.steam.wishlist.pairTitle')}</summary>
						<div className='steam-wishlist-tool-body'>
							<p>{t('admin.steam.wishlist.pairDescription')}</p>
							<button className='btn btn-secondary btn-sm' onClick={() => void pairBrowser()}>
								{t('admin.steam.wishlist.pairBrowser')}
							</button>
							{pairing && (
								<div className='steam-wishlist-pair-code'>
									<label className='steam-wishlist-field'>
										{t('admin.steam.wishlist.pairHelp')}
										<textarea rows={2} readOnly value={pairing} onFocus={(event) => event.target.select()} />
									</label>
									<button className='btn btn-secondary btn-sm' onClick={() => void copyPairing(pairing)}>
										{t('admin.steam.wishlist.copyPairing')}
									</button>
									<span role='status'>{copyStatus}</span>
								</div>
							)}
						</div>
					</details>
				)}
			</div>
			{job && (
				<div className='steam-wishlist-job-progress' role='status'>
					<strong>{t(`admin.steam.wishlist.jobStates.${job.state}`)}</strong>
					{active && job.total > 0 && <progress aria-label={t('admin.steam.wishlist.analysisTitle')} value={job.processed} max={job.total} />}
					<span>{t('admin.steam.wishlist.progress', { processed: job.processed, total: job.total, succeeded: job.succeeded, unknown: job.unknown })}</span>
					{combined && (
						<span>
							{t('admin.steam.wishlist.providerProgress', {
								count: job.items.flatMap((item) => Object.values(item.sources ?? {})).filter((source) => source.status !== 'pending').length,
								total: job.total * 2,
							})}
						</span>
					)}
					{job.currentAppId && <span>{t('admin.steam.wishlist.currentApp', { appId: job.currentAppId })}</span>}
				</div>
			)}
			{pending && (
				<div className='steam-wishlist-import-actions'>
					<span>{t('admin.steam.wishlist.ready', { count: pending.items.length })}</span>
					<small>
						{pending.analysisCountry
							? t('admin.steam.wishlist.importRestoresAnalysis', { country: pending.analysisCountry })
							: t('admin.steam.wishlist.importDoesNotRestorePrices')}
					</small>
					<button className='btn btn-secondary btn-sm' disabled={saving} onClick={() => void importItems(false)}>
						{t('admin.steam.wishlist.merge')}
					</button>
					<button className='btn btn-primary btn-sm' disabled={saving || pending.complete === false} onClick={() => void importItems(true)}>
						{t('admin.steam.wishlist.replace')}
					</button>
				</div>
			)}
		</aside>
	)
}
