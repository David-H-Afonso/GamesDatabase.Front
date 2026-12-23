import type { SteamWishlistAnalysisItem, SteamWishlistBrowserObservation, SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'

export type WishlistSort = 'original' | 'name' | 'discount' | 'price' | 'steamState' | 'score' | 'action' | 'akp' | 'akpState' | 'archivedcatalog' | 'appId'

export const recommendationPriority = (action: string) => (action === 'superDeal' ? 0 : action === 'steamOpportunity' ? 1 : 2)

export function providerState(source?: SteamWishlistBrowserObservation): string {
	if (!source) return 'unchecked'
	if (source.correctionSource === 'manual') return source.reason === 'manualFound' ? 'manualFound' : 'manualMissing'
	if (source.catalogCoverage && source.status === 'unknown') return source.catalogCoverage
	if (source.status === 'ok' && source.variant) return source.variant === 'unknown' ? 'methodUnknown' : source.variant
	return source.reason ?? source.status
}

export function wishlistAdvice(
	steam?: SteamWishlistPrice,
	sources?: SteamWishlistAnalysisItem['sources'],
	meta?: Pick<SteamWishlistAnalysisItem, 'isDlc' | 'onlineHeavy'>
): { action: string; score: number; alternative?: string; provisional?: boolean } {
	const akp = sources?.akp
	const officialSteam = akp?.status === 'ok' && /^steam$/i.test(akp.merchant?.trim() ?? '')
	const fg = sources?.archivedcatalog
	if (steam?.status === 'ok' && steam.isFree) return { action: 'free', score: 100 }
	const price = steam?.status === 'ok' ? steam.finalMinor : undefined
	const standard = fg?.status === 'ok' && (fg.variant === 'standard' || fg.variant === 'without')
	if (fg?.status === 'pending' || akp?.status === 'pending') return { action: 'checking', score: 0 }
	if (price == null) {
		if (!meta?.isDlc && standard) return { action: 'available', score: 55 }
		if (!meta?.isDlc && fg?.status === 'ok' && fg.variant === 'unknown') return { action: 'reviewArchivedCatalog', score: 45 }
		return { action: 'unknown', score: 0 }
	}
	const eur = steam?.currency === 'EUR'
	const key = !officialSteam && akp?.status === 'ok' && akp.currency && akp.currency === steam?.currency ? akp.finalMinor : undefined
	const suspicious = key != null && ((eur && price >= 800 && key < price * 0.25) || (meta?.isDlc && key < price * 0.5))
	const cheaper = key != null && key < price && !suspicious
	const gift = akp?.unverifiedGift
	const possibleSavings = gift != null && gift.currency === steam?.currency && gift.finalMinor < price && !cheaper
	const half = cheaper && key <= price * 0.55
	const discount = steam?.discountPercent ?? 0
	const low = eur && price <= 500
	const strong = discount >= 70 || low
	const exceptional = eur && price <= 400 && discount >= 85
	const isResolved = (source?: SteamWishlistBrowserObservation) => source?.status === 'ok' || source?.reason === 'noExactMatch' || source?.reason === 'dlc'
	const steamAdvice = (score: number) => (!isResolved(fg) || !isResolved(akp) ? { action: 'verifySources', score: 0 } : { action: 'buy', score })
	const keyAdvice = (score: number) => ({ action: 'keyshop', score })
	if (meta?.isDlc) {
		if (cheaper || suspicious) return { action: 'reviewKey', score: 65 }
		return strong ? steamAdvice(80) : { action: 'wait', score: 30 }
	}
	if (fg?.correctionSource === 'manual' && fg.reason === 'manualFound') return { action: 'reviewArchivedCatalog', score: 45 }
	const provisional = !isResolved(akp) || !isResolved(fg)
	const worthwhile = eur && ((price <= 500 && discount >= 65) || (price <= 600 && discount >= 75))
	const previousKey = akp?.previous
	if (
		(exceptional || worthwhile) &&
		(akp?.status === 'blocked' || akp?.status === 'unavailable') &&
		previousKey?.status === 'ok' &&
		!/^steam$/i.test(previousKey.merchant?.trim() ?? '') &&
		previousKey.currency === steam?.currency &&
		previousKey.finalMinor != null &&
		previousKey.finalMinor > 0 &&
		previousKey.finalMinor < price
	)
		return { action: 'verifySources', score: 0 }
	if (possibleSavings) return { action: 'reviewGift', score: 52 }
	if (exceptional && !cheaper && !suspicious) return { action: 'superDeal', score: provisional ? 97 : 98, provisional }
	if (worthwhile && !cheaper && !suspicious && !possibleSavings && !(fg?.status === 'ok' && fg.variant === 'unknown'))
		return { action: 'steamOpportunity', score: provisional ? 88 : 89, provisional }
	if (fg?.status === 'blocked' || fg?.status === 'unavailable' || (fg?.status === 'skipped' && fg.reason === 'blocked')) return { action: 'archivedcatalogUnavailable', score: 0 }
	if (standard) {
		const score = meta?.onlineHeavy ? (half ? 80 : 68) : discount >= 80 && eur && price <= 1000 ? 78 : half ? 82 : 55
		return { action: 'available', score, ...(meta?.onlineHeavy && cheaper ? { alternative: 'keyshop' } : {}) }
	}
	if (fg?.status === 'ok' && fg.variant === 'unknown') return { action: 'reviewArchivedCatalog', score: 45 }
	if (officialSteam && akp.currency === steam?.currency) return steamAdvice(90)
	if (meta?.onlineHeavy) {
		if (cheaper) return keyAdvice(84)
		if (strong) return steamAdvice(92)
		return { action: 'wait', score: 35 }
	}
	if (fg?.status === 'ok' && fg.variant === 'with') {
		if (half) return keyAdvice(88)
		if (low) return steamAdvice(85)
		if (cheaper) return { action: 'waitKey', score: 52 }
		return { action: 'waitVariant', score: 42 }
	}
	if (cheaper) return keyAdvice(84)
	if (strong) return steamAdvice(95)
	if (discount < 25 && (!eur || price >= 2000)) return { action: 'wait', score: 30 }
	return { action: 'offer', score: 72 }
}

/** Sort known prices only within a single currency; unknown or mixed amounts retain wishlist order. */
export function sortWishlist(
	items: SteamWishlistItem[],
	prices: Record<number, SteamWishlistPrice>,
	sort: WishlistSort,
	analysis: Record<number, SteamWishlistAnalysisItem> = {},
	descending = false
): SteamWishlistItem[] {
	const priceFor = (id: number) => (sort === 'akp' ? analysis[id]?.sources?.akp : prices[id])
	const knownCurrencies = new Set(
		items.flatMap((item) => {
			const price = priceFor(item.appId)
			return price?.status === 'ok' && price.finalMinor != null && price.currency ? [price.currency] : []
		})
	)
	const original = (a: SteamWishlistItem, b: SteamWishlistItem) => a.position - b.position || a.appId - b.appId
	const direction = descending ? -1 : 1
	return [...items].sort((a, b) => {
		if (sort === 'name') return direction * a.name.localeCompare(b.name) || original(a, b)
		if (sort === 'appId') return direction * (a.appId - b.appId)
		if (sort === 'archivedcatalog' || sort === 'akpState') {
			const provider = sort === 'archivedcatalog' ? 'archivedcatalog' : 'akp'
			return direction * providerState(analysis[a.appId]?.sources?.[provider]).localeCompare(providerState(analysis[b.appId]?.sources?.[provider])) || original(a, b)
		}
		if (sort === 'steamState') return direction * (prices[a.appId]?.status ?? 'unchecked').localeCompare(prices[b.appId]?.status ?? 'unchecked') || original(a, b)
		if (sort === 'discount') {
			const left = prices[a.appId]
			const right = prices[b.appId]
			const leftDiscount = left?.status === 'ok' ? (left.discountPercent ?? -1) : -1
			const rightDiscount = right?.status === 'ok' ? (right.discountPercent ?? -1) : -1
			return direction * (rightDiscount - leftDiscount) || original(a, b)
		}
		if (sort === 'price' || sort === 'akp') {
			const amount = (item: SteamWishlistItem) => {
				const price = priceFor(item.appId)
				if (sort === 'price' && prices[item.appId]?.status === 'ok' && prices[item.appId]?.isFree) return 0
				return price?.status === 'ok' && price.finalMinor != null && price.currency ? price.finalMinor : Number.POSITIVE_INFINITY
			}
			const left = amount(a),
				right = amount(b)
			return (
				Number(!Number.isFinite(left)) - Number(!Number.isFinite(right)) ||
				(knownCurrencies.size <= 1 ? direction * (left - right) : 0) ||
				(sort === 'akp' ? direction * providerState(analysis[a.appId]?.sources?.akp).localeCompare(providerState(analysis[b.appId]?.sources?.akp)) : 0) ||
				original(a, b)
			)
		}
		if (sort === 'score' || sort === 'action') {
			const left = wishlistAdvice(prices[a.appId], analysis[a.appId]?.sources, analysis[a.appId])
			const right = wishlistAdvice(prices[b.appId], analysis[b.appId]?.sources, analysis[b.appId])
			return (
				direction *
					((sort === 'action' ? recommendationPriority(left.action) - recommendationPriority(right.action) || left.action.localeCompare(right.action) : 0) ||
						right.score - left.score) || original(a, b)
			)
		}
		return direction * original(a, b)
	})
}
