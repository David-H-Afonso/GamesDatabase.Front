import type { SteamWishlistBrowserObservation, SteamWishlistKeyPrices } from '@/services/SteamService/SteamService'

const DAY = 86_400_000
const isSteam = (source: SteamWishlistBrowserObservation) => /^steam$/i.test(source.merchant?.trim() ?? '')

/** The cheapest key known: gg.deals or AllKeyShop. One covers for the other, and a price from an earlier check is only a last price. */
export function bestKey(akp?: SteamWishlistBrowserObservation, prices?: SteamWishlistKeyPrices, checkedAt?: string): SteamWishlistBrowserObservation | undefined {
	if (akp?.correctionSource === 'manual' || !prices?.keyshopMinor || !prices.currency) return akp
	const gg: SteamWishlistBrowserObservation = {
		status: 'ok',
		finalMinor: prices.keyshopMinor,
		currency: prices.currency,
		merchant: 'GG.deals',
		sourceUrl: prices.sourceUrl,
		checkedAt: prices.checkedAt,
		unverifiedGift: akp?.unverifiedGift,
	}
	// Steam was read again later and gg.deals was not: it did not answer that time.
	const old = !!checkedAt && Date.parse(checkedAt) - Date.parse(prices.checkedAt) > DAY
	if (akp?.status === 'ok' && !isSteam(akp)) return !old && akp.currency === gg.currency && gg.finalMinor! < (akp.finalMinor ?? Infinity) ? gg : akp
	if (!old) return gg
	if (!akp) return { status: 'unavailable', previous: gg }
	const newer = !akp.previous?.checkedAt || Date.parse(akp.previous.checkedAt) < Date.parse(prices.checkedAt)
	return ['blocked', 'unavailable', 'skipped'].includes(akp.status) && newer ? { ...akp, previous: gg } : akp
}
