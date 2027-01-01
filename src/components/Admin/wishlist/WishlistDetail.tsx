import { useTranslation } from 'react-i18next'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import { KeyPrices } from './KeyPrices'
import { rowSummary } from './rowSummary'
import { moduleObservation } from './sourceLinks'
import type { WishlistData } from './useWishlistData'
import { adviceLabel, formatDay, formatPrice, providerLabelKey, steamHeaderUrl } from './wishlistFormat'
import { WishlistSource } from './WishlistSource'

interface Props {
	item: SteamWishlistItem
	data: WishlistData
	onClose: () => void
	onAdd: () => void
	onOpen: () => void
	onMark: () => void
}

/** One game in full: the recommendation, every source and the manual review. */
export function WishlistDetail({ item, data, onClose, onAdd, onOpen, onMark }: Props) {
	const { t, i18n } = useTranslation()
	const { prices, analysis, country, active, startingAnalysis, startAnalysis, refresh, error } = data
	const price = prices[item.appId]
	const meta = analysis[item.appId]
	const row = rowSummary(price, meta)
	const verdict = adviceLabel(row.action, row.availableOn, data.sources)
	const money = (minor: number) => formatPrice(minor, price!.currency!, i18n.language)
	const steam = !price
		? t('admin.steam.wishlist.notChecked')
		: price.status !== 'ok'
			? t(`admin.steam.wishlist.missingPrice.${price.status}`)
			: price.isFree
				? t('admin.steam.wishlist.free')
				: price.finalMinor != null && price.currency
					? money(price.finalMinor)
					: t('admin.steam.wishlist.missingPrice.unavailable')
	return (
		<CollectionSheet
			open
			wide
			className='wl-sheet'
			onClose={onClose}
			title={item.name}
			footer={
				<>
					<button type='button' className='gdb-button' disabled={active || startingAnalysis} onClick={() => void startAnalysis(item.appId)}>
						{startingAnalysis ? t('admin.steam.wishlist.analysisStarting') : t('admin.steam.wishlist.analyzeOne')}
					</button>
					{item.gdbGameId ? (
						<button type='button' className='gdb-button gdb-button--primary' onClick={onOpen}>
							{t('admin.steam.wishlist.openInGdbShort')}
						</button>
					) : (
						<button type='button' className='gdb-button gdb-button--primary' onClick={onAdd}>
							{t('admin.steam.wishlist.addToGdb')}
						</button>
					)}
				</>
			}>
			<img
				className='wl-sheet__art'
				key={item.headerImageUrl}
				src={item.headerImageUrl || steamHeaderUrl(item.appId)}
				alt=''
				width='460'
				height='215'
				referrerPolicy='no-referrer'
				onError={(event) => {
					event.currentTarget.hidden = true
				}}
			/>
			<div className='wl-sheet__advice'>
				<p className='wl-sheet__verdict' data-tone={row.tone}>
					{row.unchecked ? t('admin.steam.wishlist.notChecked') : 'name' in verdict ? t(verdict.key, { name: verdict.name }) : t(verdict.key)}
				</p>
				<button type='button' className='gdb-text-button' aria-haspopup='dialog' onClick={onMark}>
					{t('admin.steam.wishlist.markChange')}
				</button>
			</div>
			{row.manual && <p>{t('admin.steam.wishlist.markedByYou')}</p>}
			{row.provisional && <p>{t('admin.steam.wishlist.provisionalDeal')}</p>}
			{row.onlineAlternative && <p>{t('admin.steam.wishlist.onlineAlternative')}</p>}
			{error && (
				<p role='alert' className='wl-error'>
					{error}
				</p>
			)}
			<section className='wl-source' aria-label='Steam'>
				<div className='wl-source__head'>
					<h3>Steam</h3>
					<strong className='wl-source__price'>{steam}</strong>
				</div>
				{price?.status === 'ok' && !!price.discountPercent && (
					<p>
						<span className='wl-discount'>−{price.discountPercent} %</span>
						{price.initialMinor != null && price.currency && <s>{money(price.initialMinor)}</s>}
					</p>
				)}
				{row.lastSteam && (
					<p>
						{formatPrice(row.lastSteam.minor, row.lastSteam.currency, i18n.language)} ·{' '}
						{t('admin.steam.wishlist.priceFrom', { date: formatDay(row.lastSteam.date, i18n.language) })}
					</p>
				)}
				{price?.currency && (
					<p>
						{price.observedLowMinor != null
							? `${t('admin.steam.wishlist.observedLow', { price: money(price.observedLowMinor) })}${
									price.observedSince ? `, ${t('admin.steam.wishlist.observedSince', { date: formatDay(price.observedSince, i18n.language) })}` : ''
								}`
							: t('admin.steam.wishlist.noObservedLow')}
					</p>
				)}
				{price && !row.missing && (
					<p data-caution={row.staleSince ? true : undefined}>{t('admin.steam.wishlist.priceFrom', { date: formatDay(price.checkedAt, i18n.language) })}</p>
				)}
				<div className='wl-source__links'>
					<a className='wl-source__link' href={price?.sourceUrl ?? `https://store.steampowered.com/app/${item.appId}/`} target='_blank' rel='noreferrer'>
						{t('admin.steam.wishlist.openPage', { provider: 'Steam' })}
					</a>
				</div>
			</section>
			{meta?.keyPrices && <KeyPrices prices={meta.keyPrices} />}
			<WishlistSource key={`akp:${country}`} item={item} provider='akp' observation={meta?.sources?.akp} country={country} refresh={refresh} />
			{data.sources.map((source) => (
				<WishlistSource
					key={`${source.id}:${country}`}
					item={item}
					provider={source.id}
					module={source}
					observation={moduleObservation(meta, source)}
					allowedSchemes={data.linkSchemes}
					country={country}
					refresh={refresh}
				/>
			))}
			<p className='wl-sheet__ids'>
				{t('admin.steam.wishlist.identity', { position: item.position + 1, appId: item.appId })}
				{item.gdbGameId && `, ${t('admin.steam.wishlist.inGdb', { id: item.gdbGameId })}`}
				{meta?.isDlc && `, ${t(`admin.steam.wishlist.${providerLabelKey('dlc')}`)}`}
			</p>
		</CollectionSheet>
	)
}
