import { useTranslation } from 'react-i18next'
import type { SteamWishlistKeyPrices } from '@/services/SteamService/SteamService'
import { formatDay, formatPrice } from './wishlistFormat'

/** What gg.deals says about one game, with the link its terms ask for. */
export function KeyPrices({ prices }: { prices: SteamWishlistKeyPrices }) {
	const { t, i18n } = useTranslation()
	const money = (minor?: number) => (minor && prices.currency ? formatPrice(minor, prices.currency, i18n.language) : undefined)
	const store = money(prices.storeMinor)
	const lowest = money(prices.lowestKeyshopMinor)
	return (
		<section className='wl-source' aria-label='GG.deals'>
			<div className='wl-source__head'>
				<h3>GG.deals</h3>
				{prices.keyshopMinor ? <strong className='wl-source__price'>{money(prices.keyshopMinor)}</strong> : <span>{t('admin.steam.wishlist.noKeys')}</span>}
			</div>
			{store && <p>{t('admin.steam.wishlist.cheapestStore', { price: store })}</p>}
			{lowest && <p>{t('admin.steam.wishlist.lowestKey', { price: lowest })}</p>}
			<p>{t('admin.steam.wishlist.priceFrom', { date: formatDay(prices.checkedAt, i18n.language) })}</p>
			<div className='wl-source__links'>
				<a className='wl-source__link' href={prices.sourceUrl ?? 'https://gg.deals/'} target='_blank' rel='noreferrer'>
					{t('admin.steam.wishlist.openPage', { provider: 'GG.deals' })}
				</a>
			</div>
		</section>
	)
}
