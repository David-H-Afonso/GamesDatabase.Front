import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService, type SteamWishlistBrowserObservation, type SteamWishlistItem, type SteamWishlistSource } from '@/services/SteamService/SteamService'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { providerState } from '../wishlistSorting'
import { formatDay, formatPrice, providerLabelKey } from './wishlistFormat'
import { httpsUrl, moduleLinks, sourceLinks } from './sourceLinks'

interface Props {
	item: SteamWishlistItem
	provider: string
	module?: SteamWishlistSource
	observation?: SteamWishlistBrowserObservation
	allowedSchemes?: string[]
	country: string
	refresh: () => Promise<void>
}

/** Everything one external provider knows about a game, with its manual review. */
export function WishlistSource({ item, provider, module, observation, allowedSchemes = ['https'], country, refresh }: Props) {
	const { t, i18n } = useTranslation()
	const [saving, setSaving] = useState(false)
	const [failed, setFailed] = useState(false)
	const source: SteamWishlistBrowserObservation = observation ?? { status: 'unknown' }
	const manual = source.correctionSource === 'manual'
	const name = module?.name ?? 'AllKeyShop'
	const state = providerState(observation)
	const { searchUrl, pageUrl } = sourceLinks(item.name, provider, observation)
	const badge = module?.badges.find((entry) => entry.id === source.badgeId)
	const links = moduleLinks(source.links, i18n.language, allowedSchemes)
	const money = (minor: number, currency: string) => formatPrice(minor, currency, i18n.language)
	const amount = source.status === 'ok' && source.finalMinor != null && source.currency ? money(source.finalMinor, source.currency) : null
	const label = manual
		? t(`admin.steam.wishlist.${source.reason === 'manualFound' ? 'manualFound' : 'manualMissing'}`)
		: badge
			? i18n.language.toLowerCase().startsWith('es')
				? badge.labelEs
				: badge.labelEn
			: t(`admin.steam.wishlist.${providerLabelKey(state)}`, { defaultValue: t('admin.steam.wishlist.states.unknown') })
	const facts = [
		source.status === 'ok' ? source.merchant : undefined,
		source.region,
		source.edition,
		source.status === 'ok' ? source.size : undefined,
		source.correctionSource && !manual && t('admin.steam.wishlist.officialPriceExcluded'),
		source.checkedAt && formatDay(source.checkedAt, i18n.language),
	].filter(Boolean)
	const reason = source.reason && !manual ? t(`admin.steam.wishlist.providerReasons.${source.reason}`, { defaultValue: '' }) : ''
	const previousUrl = httpsUrl(source.previous?.sourceUrl)

	return (
		<section className='wl-source' aria-label={name}>
			<div className='wl-source__head'>
				<h3>{name}</h3>
				{amount != null ? <strong className='wl-source__price'>{amount}</strong> : <span data-tone={badge?.tone}>{label}</span>}
			</div>
			{httpsUrl(source.coverUrl) && (
				<img
					className='wl-source__cover'
					src={source.coverUrl}
					loading='lazy'
					referrerPolicy='no-referrer'
					alt=''
					onError={(event) => {
						event.currentTarget.hidden = true
					}}
				/>
			)}
			{reason && reason !== label && <p>{reason}</p>}
			{facts.length > 0 && <p>{facts.join(', ')}</p>}
			{!!source.tags?.length && <p>{source.tags.slice(0, 4).join(', ')}</p>}
			{source.unverifiedGift && (
				<p data-caution>
					{t('admin.steam.wishlist.unverifiedGift', { price: money(source.unverifiedGift.finalMinor, source.unverifiedGift.currency), merchant: source.unverifiedGift.merchant })}
				</p>
			)}
			{source.previous && previousUrl && (
				<a className='wl-source__link' href={previousUrl} target='_blank' rel='noreferrer'>
					{t('admin.steam.wishlist.previousObservation')}
					{source.previous.finalMinor != null && source.previous.currency ? ` ${money(source.previous.finalMinor, source.previous.currency)}` : ''}
					{source.previous.checkedAt ? `, ${formatDay(source.previous.checkedAt, i18n.language)}` : ''}
				</a>
			)}
			<div className='wl-source__links'>
				{(pageUrl ?? searchUrl) && (
					<a className='wl-source__link' href={pageUrl ?? searchUrl} target='_blank' rel='noreferrer'>
						{t(pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: name })}
					</a>
				)}
				{links.map((link) => (
					<span className='wl-link-item' key={link.id}>
						<a className='wl-source__link' href={link.href} {...(link.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
							{link.label}
							{link.external && <CollectionIcon name='external' />}
						</a>
						{link.opensApp && <small className='wl-opens-app'>{t('admin.steam.wishlist.opensApp', { scheme: link.scheme })}</small>}
					</span>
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
