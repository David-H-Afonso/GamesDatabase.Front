import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService, type SteamWishlistBrowserObservation, type SteamWishlistItem } from '@/services/SteamService/SteamService'
import { providerState } from '../wishlistSorting'
import { formatDay, formatPrice, providerLabelKey } from './wishlistFormat'
import { sourceLinks } from './sourceLinks'

interface Props {
	item: SteamWishlistItem
	provider: 'akp' | 'archivedcatalog'
	observation?: SteamWishlistBrowserObservation
	country: string
	refresh: () => Promise<void>
}

/** Everything one external provider knows about a game, with its manual review. */
export function WishlistSource({ item, provider, observation, country, refresh }: Props) {
	const { t, i18n } = useTranslation()
	const [saving, setSaving] = useState(false)
	const [failed, setFailed] = useState(false)
	const source: SteamWishlistBrowserObservation = observation ?? { status: 'unknown' }
	const manual = source.correctionSource === 'manual'
	const name = provider === 'akp' ? 'AllKeyShop' : 'ArchivedCatalog'
	const state = providerState(observation)
	const { searchUrl, pageUrl, archivelinks, archive } = sourceLinks(item.name, provider, observation)
	const money = (minor: number, currency: string) => formatPrice(minor, currency, i18n.language)
	const amount = source.status === 'ok' && source.finalMinor != null && source.currency ? money(source.finalMinor, source.currency) : null
	const label = manual
		? t(`admin.steam.wishlist.${source.reason === 'manualFound' ? 'manualFound' : 'manualMissing'}`)
		: t(`admin.steam.wishlist.${providerLabelKey(state)}`, { defaultValue: t('admin.steam.wishlist.states.unknown') })
	const facts = [
		source.status === 'ok' ? source.merchant : undefined,
		source.region,
		source.edition,
		source.status === 'ok' ? archive?.size : undefined,
		source.status === 'ok' ? archive?.languages : undefined,
		source.catalogSource && t('admin.steam.wishlist.catalogSource'),
		source.correctionSource && !manual && t('admin.steam.wishlist.officialPriceExcluded'),
		source.checkedAt && formatDay(source.checkedAt, i18n.language),
	].filter(Boolean)
	const reason = source.reason && !manual ? t(`admin.steam.wishlist.providerReasons.${source.reason}`, { defaultValue: '' }) : ''

	return (
		<section className='wl-source' aria-label={name}>
			<div className='wl-source__head'>
				<h3>{name}</h3>
				{amount != null ? <strong className='wl-source__price'>{amount}</strong> : <span data-variant={source.variant === 'with' || undefined}>{label}</span>}
			</div>
			{archive?.coverUrl?.startsWith('https://') && (
				<img
					className='wl-source__cover'
					src={archive.coverUrl}
					loading='lazy'
					referrerPolicy='no-referrer'
					alt=''
					onError={(event) => {
						event.currentTarget.hidden = true
					}}
				/>
			)}
			{amount != null && source.variant && <p>{label}</p>}
			{reason && reason !== label && <p>{reason}</p>}
			{facts.length > 0 && <p>{facts.join(' · ')}</p>}
			{!!archive?.tags?.length && <p>{archive.tags.slice(0, 4).join(', ')}</p>}
			{source.unverifiedGift && (
				<p data-caution>
					{t('admin.steam.wishlist.unverifiedGift', { price: money(source.unverifiedGift.finalMinor, source.unverifiedGift.currency), merchant: source.unverifiedGift.merchant })}
				</p>
			)}
			{source.previous && (
				<a className='wl-source__link' href={source.previous.sourceUrl} target='_blank' rel='noreferrer'>
					{t('admin.steam.wishlist.previousObservation')}
					{source.previous.finalMinor != null && source.previous.currency ? ` ${money(source.previous.finalMinor, source.previous.currency)}` : ''}
					{source.previous.checkedAt ? ` · ${formatDay(source.previous.checkedAt, i18n.language)}` : ''}
				</a>
			)}
			<div className='wl-source__links'>
				<a className='wl-source__link' href={pageUrl ?? searchUrl} target='_blank' rel='noreferrer'>
					{t(pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: name })}
				</a>
				{archivelinks.map((archivelink, index) => (
					<a className='wl-source__link' key={archivelink} href={archivelink}>
						{t('admin.steam.wishlist.downloadArchive')}
						{archivelinks.length > 1 ? ` ${index + 1}` : ''}
					</a>
				))}
			</div>
			{source.status !== 'skipped' && (
				<details className='wl-review'>
					<summary>{t('admin.steam.wishlist.manualReview')}</summary>
					<form
						key={`${source.correctionSource}:${source.sourceUrl}`}
						onSubmit={async (event) => {
							event.preventDefault()
							const data = new FormData(event.currentTarget)
							const url = String(data.get('sourceUrl') ?? '').trim()
							setSaving(true)
							setFailed(false)
							try {
								await steamService.overrideWishlistSource(item.appId, country, provider, String(data.get('decision')), url || undefined)
								await refresh()
							} catch {
								setFailed(true)
							} finally {
								setSaving(false)
							}
						}}>
						<label>
							{t('admin.steam.wishlist.manualDecision')}
							<select name='decision' defaultValue={manual ? (source.reason === 'manualFound' ? 'found' : 'missing') : 'auto'}>
								<option value='auto'>{t('admin.steam.wishlist.manualAuto')}</option>
								<option value='found'>{t('admin.steam.wishlist.manualFound')}</option>
								<option value='missing'>{t('admin.steam.wishlist.manualMissing')}</option>
							</select>
						</label>
						<label>
							{t('admin.steam.wishlist.manualUrl')}
							<input type='url' name='sourceUrl' defaultValue={manual ? source.sourceUrl : ''} maxLength={500} />
						</label>
						{failed && (
							<p role='alert' className='wl-error'>
								{t('admin.steam.wishlist.manualError')}
							</p>
						)}
						<button className='gdb-button' type='submit' disabled={saving}>
							{t('admin.steam.wishlist.manualSave')}
						</button>
					</form>
				</details>
			)}
		</section>
	)
}
