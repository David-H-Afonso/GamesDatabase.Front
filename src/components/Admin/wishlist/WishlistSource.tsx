import { useTranslation } from 'react-i18next'
import { steamService, type SteamWishlistBrowserObservation, type SteamWishlistItem } from '@/services/SteamService/SteamService'
import { providerState } from '../wishlistSorting'
import { formatPrice, providerLabelKey } from './wishlistFormat'

interface Props {
	item: SteamWishlistItem
	provider: 'akp' | 'archivedcatalog'
	observation?: SteamWishlistBrowserObservation
	country: string
	setError: (message: string) => void
	refresh: () => Promise<void>
}

/** What one external provider knows about a game, with its manual review. */
export function WishlistSource({ item, provider, observation, country, setError, refresh }: Props) {
	const { t } = useTranslation()
	const source: SteamWishlistBrowserObservation = observation ?? { status: 'unknown' }
	const manual = source.correctionSource === 'manual'
	const query = encodeURIComponent(item.name)
	const searchUrl = provider === 'akp' ? `https://www.allkeyshop.com/blog/products/?search_name=${query}` : `https://archived-source.invalid/?s=${query}`
	const state = providerState(observation)
	const amount = source.status === 'ok' && source.finalMinor != null && source.currency ? formatPrice(source.finalMinor, source.currency) : null
	const label = manual
		? t(`admin.steam.wishlist.${source.reason === 'manualFound' ? 'manualFound' : 'manualMissing'}`)
		: t(`admin.steam.wishlist.${providerLabelKey(state)}`, { defaultValue: t('admin.steam.wishlist.states.unknown') })
	const merchant = source.status === 'ok' ? source.merchant : undefined
	const metadata = [merchant, source.region].filter(Boolean).join(' · ')
	const archive = source.status === 'ok' && source.catalogSource === 'archivedcatalogDaily' ? source.archiveDetails : undefined
	const archiveInfo = [source.variant && source.edition, archive?.size, archive?.languages].filter(Boolean).join(' · ')
	const archivelinks =
		source.variant === 'without' || source.variant === 'standard'
			? (archive?.archivelinks ?? (archive?.archivelink ? [archive.archivelink] : [])).filter((link) => /^archivelink:\?xt=urn:archiveid:(?:[a-fA-F0-9]{40}|[A-Za-z2-7]{32})(?:&[!-~]*)?$/.test(link))
			: []
	const details = [
		metadata,
		source.edition,
		source.catalogSource && t('admin.steam.wishlist.catalogSource'),
		source.correctionSource && t('admin.steam.wishlist.officialPriceExcluded'),
		source.reason && t(`admin.steam.wishlist.providerReasons.${source.reason}`, { defaultValue: label }),
		source.checkedAt && new Date(source.checkedAt).toLocaleString(),
	]
		.filter(Boolean)
		.join(' · ')
	const value =
		amount != null ? (
			<strong>{amount}</strong>
		) : (
			<span className='steam-wishlist-pill' data-status={source.variant === 'with' ? 'variant' : source.status}>
				{label}
			</span>
		)
	return (
		<div className='steam-wishlist-source' title={details || undefined}>
			{archive?.coverUrl?.startsWith('https://') && (
				<img
					className='steam-wishlist-archive-cover'
					src={archive.coverUrl}
					loading='lazy'
					referrerPolicy='no-referrer'
					alt=''
					onError={(event) => {
						event.currentTarget.hidden = true
					}}
				/>
			)}
			<div className='steam-wishlist-source-heading'>
				<a href={source.sourceUrl && (source.status === 'ok' || manual) ? source.sourceUrl : searchUrl} target='_blank' rel='noreferrer'>
					{value}
				</a>
				{archivelinks.map((archivelink, index) => {
					const name = `${t('admin.steam.wishlist.downloadArchive')}${archivelinks.length > 1 ? ` ${index + 1}` : ''}`
					return (
						<a className='steam-wishlist-archivelink' key={archivelink} href={archivelink} aria-label={name} title={name}>
							<svg viewBox='0 0 24 24' width='16' height='16' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
								<path d='M4 5h4v8a4 4 0 0 0 8 0V5h4v8a8 8 0 0 1-16 0zM4 9h4m8 0h4' />
							</svg>
							{archivelinks.length > 1 && <span aria-hidden='true'>{index + 1}</span>}
						</a>
					)
				})}
			</div>
			{archiveInfo && source.status === 'ok' && <small className='steam-wishlist-source-meta'>{archiveInfo}</small>}
			{!!archive?.tags?.length && (
				<span className='steam-wishlist-archive-tags'>
					{archive.tags.slice(0, 4).map((tag) => (
						<small key={tag}>{tag}</small>
					))}
				</span>
			)}
			{metadata && <small className='steam-wishlist-source-meta'>{metadata}</small>}
			{source.unverifiedGift && (
				<small className='steam-wishlist-source-meta'>
					{t('admin.steam.wishlist.unverifiedGift', {
						price: formatPrice(source.unverifiedGift.finalMinor, source.unverifiedGift.currency),
						merchant: source.unverifiedGift.merchant,
					})}
				</small>
			)}
			{source.previous && (
				<a className='steam-wishlist-previous' href={source.previous.sourceUrl} target='_blank' rel='noreferrer'>
					{t('admin.steam.wishlist.previousObservation')}
					{source.previous.checkedAt && ` · ${new Date(source.previous.checkedAt).toLocaleDateString()}`}
				</a>
			)}
			{source.status !== 'skipped' && (
				<details className='steam-wishlist-override'>
					<summary>{t('admin.steam.wishlist.manualReview')}</summary>
					<form
						onSubmit={async (event) => {
							event.preventDefault()
							const data = new FormData(event.currentTarget)
							const decision = String(data.get('decision'))
							const url = String(data.get('sourceUrl') ?? '').trim()
							setError('')
							try {
								await steamService.overrideWishlistSource(item.appId, country, provider, decision, url || undefined)
								await refresh()
							} catch {
								setError(t('admin.steam.wishlist.manualError'))
							}
						}}>
						<a href={searchUrl} target='_blank' rel='noreferrer'>
							{t('admin.steam.wishlist.searchSource')}
						</a>
						<label className='steam-wishlist-field'>
							{t('admin.steam.wishlist.manualReview')}
							<select name='decision' defaultValue={manual ? (source.reason === 'manualFound' ? 'found' : 'missing') : 'auto'}>
								<option value='auto'>{t('admin.steam.wishlist.manualAuto')}</option>
								<option value='found'>{t('admin.steam.wishlist.manualFound')}</option>
								<option value='missing'>{t('admin.steam.wishlist.manualMissing')}</option>
							</select>
						</label>
						<label className='steam-wishlist-field'>
							{t('admin.steam.wishlist.manualUrl')}
							<input type='url' name='sourceUrl' defaultValue={manual ? source.sourceUrl : ''} maxLength={500} />
						</label>
						<button className='btn btn-secondary btn-sm' type='submit'>
							{t('admin.steam.wishlist.manualSave')}
						</button>
					</form>
				</details>
			)}
		</div>
	)
}
