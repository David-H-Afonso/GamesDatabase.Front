import type { SteamWishlistAnalysisItem, SteamWishlistBrowserObservation, SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { bestKey } from './wishlist/bestKey'
import { DECISION_SCORES, decisionHolds } from './wishlist/decision'

export type WishlistSort =
	| 'original'
	| 'name'
	| 'discount'
	| 'price'
	| 'low'
	| 'steamState'
	| 'score'
	| 'action'
	| 'akp'
	| 'akpState'
	| 'appId'
	| `source:${string}`
	| `size:${string}`

const PRIORITY = ['superDeal', 'steamOpportunity', 'smallBuy', 'keyDeal']
export const recommendationPriority = (action: string) => (PRIORITY.includes(action) ? PRIORITY.indexOf(action) : PRIORITY.length)

const SUPER_DISCOUNT = 80
const GOOD_DISCOUNT = 66
const NORMAL_DISCOUNT = 25
/** Below this usual price a big percentage saves next to nothing. */
const SUPER_BASE_MINOR = 1000
/** What counts as cheap: the limit of a super deal and of a small game worth buying at a modest discount. */
const CHEAP_MINOR = 500
const SMALL_DISCOUNT = 20
/** How far above the lowest price seen still counts as being at it. */
const LOW_MARGIN = 1.1
/** No Steam sale lasts longer, so an older discount may be over. */
export const SALE_DAYS = 14

export function providerState(source?: SteamWishlistBrowserObservation): string {
	if (!source) return 'unchecked'
	if (source.correctionSource === 'manual') return source.reason === 'manualFound' ? 'manualFound' : 'manualMissing'
	if (source.status === 'ok' && source.badgeId) return source.badgeId
	return source.reason ?? source.status
}

/** The first module that says the game can already be played elsewhere. */
export function availableModule(sources?: SteamWishlistAnalysisItem['sources']): string | undefined {
	return Object.entries(sources ?? {}).find(([id, source]) => id !== 'akp' && source?.status === 'ok' && source.alreadyAvailable)?.[0]
}

/** Steam's usual price: what it was before the discount. */
function basePrice(steam: SteamWishlistPrice): number {
	const final = steam.finalMinor ?? 0
	const discount = steam.discountPercent ?? 0
	return steam.initialMinor || (discount > 0 && discount < 100 ? final / (1 - discount / 100) : final)
}

/**
 * What to do about a game. The cheapest shop wins, so a cheaper key beats Steam; Steam is kept only when it is
 * a super deal by itself and the key saves less than 20%. How good the deal is depends on Steam's usual price.
 * A game that is already available in another library beats ordinary offers, except for games played online.
 */
export function automaticAdvice(
	steam?: SteamWishlistPrice,
	sources?: SteamWishlistAnalysisItem['sources'],
	meta?: Pick<SteamWishlistAnalysisItem, 'isDlc' | 'onlineHeavy' | 'keyPrices'>,
	now = Date.now()
): { action: string; score: number; alternative?: string; provisional?: boolean } {
	const akp = bestKey(sources?.akp, meta?.keyPrices, steam?.checkedAt)
	const modules = Object.entries(sources ?? {})
		.filter(([id]) => id !== 'akp')
		.map(([, source]) => source)
	const available = !!availableModule(sources)
	if (steam?.status === 'ok' && steam.isFree) return { action: 'free', score: 100 }
	if (modules.some((source) => source?.status === 'pending') || akp?.status === 'pending') return { action: 'checking', score: 0 }
	const price = steam?.status === 'ok' ? steam.finalMinor : undefined
	if (price == null || !steam) {
		if (available && !meta?.onlineHeavy && !meta?.isDlc) return { action: 'available', score: 55 }
		return { action: 'unknown', score: 0 }
	}

	const base = basePrice(steam)
	const discount = steam.discountPercent ?? 0
	const officialSteam = /^steam$/i.test(akp?.merchant?.trim() ?? '')
	const key = !officialSteam && akp?.status === 'ok' && akp.currency && akp.currency === steam.currency ? akp.finalMinor : undefined
	const suspicious = key != null && ((price >= 800 && key < price * 0.25) || (!!meta?.isDlc && key < price * 0.5))
	// A game already available elsewhere beats an ordinary sale, except in games made to be played online.
	const alternativeEnough = available && !meta?.onlineHeavy && !meta?.isDlc
	const checked = Date.parse(steam.checkedAt)
	const recent = !(now - checked > SALE_DAYS * 86_400_000)
	const beenCheaper = steam.observedLowMinor != null && price > steam.observedLowMinor * LOW_MARGIN
	const superDeal = discount >= SUPER_DISCOUNT && base >= SUPER_BASE_MINOR && price <= CHEAP_MINOR && !beenCheaper
	const beatsSteam = (other: number) => other < price && !(superDeal && recent && other > price * 0.8)
	const cheaper = key != null && !suspicious && beatsSteam(key)
	const gift = akp?.unverifiedGift
	const cheaperGift = !cheaper && gift != null && gift.currency === steam.currency && beatsSteam(gift.finalMinor)
	const isResolved = (source?: SteamWishlistBrowserObservation) => source?.status === 'ok' || ['noExactMatch', 'dlc', 'noKeys'].includes(source?.reason ?? '')
	const provisional = !isResolved(akp) || modules.some((source) => !isResolved(source))

	if (discount >= GOOD_DISCOUNT && !cheaper && !cheaperGift && (superDeal || !alternativeEnough)) {
		if (!recent) return { action: 'recheck', score: 50 }
		const lastKey = akp?.status === 'blocked' || akp?.status === 'unavailable' ? akp.previous : undefined
		if (lastKey?.status === 'ok' && !/^steam$/i.test(lastKey.merchant?.trim() ?? '') && lastKey.currency === steam.currency && lastKey.finalMinor && beatsSteam(lastKey.finalMinor))
			return { action: 'verifySources', score: 0 }
		if (superDeal) return { action: 'superDeal', score: provisional ? 97 : 98, provisional }
		return beenCheaper ? { action: 'beenCheaper', score: 58 } : { action: 'steamOpportunity', score: provisional ? 88 : 89, provisional }
	}
	if (alternativeEnough) return { action: 'available', score: 55 }
	if (meta?.isDlc && (cheaper || suspicious)) return { action: 'reviewKey', score: 52 }
	if (cheaperGift) return { action: 'reviewGift', score: 52 }
	// Checked and not in any source: a small game does not need a huge discount to be worth its price.
	const noAlternative = modules.length > 0 && modules.every((source) => source && ['noExactMatch', 'manualMissing'].includes(source.reason ?? ''))
	const smallBuy = (minor: number) => noAlternative && minor <= CHEAP_MINOR && minor <= base * (1 - SMALL_DISCOUNT / 100)
	const keyDeal = cheaper && (key <= base * (1 - GOOD_DISCOUNT / 100) || smallBuy(key))
	if (cheaper) {
		if (keyDeal) return { action: 'keyDeal', score: 84 }
		return { action: 'keyshop', score: 60 }
	}
	if (recent && !beenCheaper && smallBuy(price)) return { action: 'smallBuy', score: 86 }
	return discount >= NORMAL_DISCOUNT ? { action: 'offer', score: 50 } : { action: 'wait', score: 30 }
}

/** The recommendation shown: the one chosen by hand while it holds, otherwise the calculated one. */
export function wishlistAdvice(
	steam?: SteamWishlistPrice,
	sources?: SteamWishlistAnalysisItem['sources'],
	meta?: Pick<SteamWishlistAnalysisItem, 'isDlc' | 'onlineHeavy' | 'keyPrices' | 'decision'>,
	now = Date.now()
): ReturnType<typeof automaticAdvice> & { manual?: boolean } {
	const decision = meta?.decision
	if (decision && decision.action in DECISION_SCORES && decisionHolds(decision, steam, { ...meta, sources }))
		return { action: decision.action, score: DECISION_SCORES[decision.action], manual: true }
	return automaticAdvice(steam, sources, meta, now)
}

const UNITS: Record<string, number> = { kb: 1 / 1024, mb: 1, gb: 1024, tb: 1024 * 1024 }
/** Megabytes in a source's size text ("from 12.4 GB", "850 MB"). */
export function sourceSize(text?: string): number | undefined {
	const match = text?.match(/(\d+(?:[.,]\d+)?)[^a-z]*?(?:\/\s*\d+(?:[.,]\d+)?\s*)?(kb|mb|gb|tb)/i)
	return match ? Number(match[1].replace(',', '.')) * UNITS[match[2].toLowerCase()] : undefined
}

/** The amount a column is ordered by; undefined goes last in both directions. */
function sortAmount(sort: WishlistSort, price: SteamWishlistPrice | undefined, item: SteamWishlistAnalysisItem | undefined): { value: number; currency?: string } | undefined {
	const steam = price?.status === 'ok' ? price : undefined
	const akp = bestKey(item?.sources?.akp, item?.keyPrices, price?.checkedAt)
	const money = (minor?: number, currency?: string) => (minor != null && currency ? { value: minor, currency } : undefined)
	if (sort === 'price') return steam?.isFree ? { value: 0 } : money(steam?.finalMinor, steam?.currency)
	if (sort === 'low') return money(steam?.observedLowMinor, steam?.currency)
	if (sort === 'akp') return akp?.status === 'ok' ? money(akp.finalMinor, akp.currency) : undefined
	if (sort === 'discount') return steam?.discountPercent != null ? { value: -steam.discountPercent } : undefined
	const size = sort.startsWith('size:') ? sourceSize(item?.sources?.[sort.slice(5)]?.size) : undefined
	return size == null ? undefined : { value: size }
}

/** Sort known prices only within a single currency; unknown or mixed amounts retain wishlist order. */
export function sortWishlist(
	items: SteamWishlistItem[],
	prices: Record<number, SteamWishlistPrice>,
	sort: WishlistSort,
	analysis: Record<number, SteamWishlistAnalysisItem> = {},
	descending = false
): SteamWishlistItem[] {
	const amounts = new Map(
		['price', 'low', 'akp', 'discount'].includes(sort) || sort.startsWith('size:')
			? items.map((item) => [item.appId, sortAmount(sort, prices[item.appId], analysis[item.appId])])
			: []
	)
	const comparable = new Set([...amounts.values()].flatMap((amount) => amount?.currency ?? [])).size <= 1
	const original = (a: SteamWishlistItem, b: SteamWishlistItem) => a.position - b.position || a.appId - b.appId
	const direction = descending ? -1 : 1
	return [...items].sort((a, b) => {
		if (sort === 'name') return direction * a.name.localeCompare(b.name) || original(a, b)
		if (sort === 'appId') return direction * (a.appId - b.appId)
		if (sort.startsWith('source:') || sort === 'akpState') {
			const provider = sort === 'akpState' ? 'akp' : sort.slice(7)
			return direction * providerState(analysis[a.appId]?.sources?.[provider]).localeCompare(providerState(analysis[b.appId]?.sources?.[provider])) || original(a, b)
		}
		if (sort === 'steamState') return direction * (prices[a.appId]?.status ?? 'unchecked').localeCompare(prices[b.appId]?.status ?? 'unchecked') || original(a, b)
		if (amounts.size) {
			const left = amounts.get(a.appId),
				right = amounts.get(b.appId)
			if (!left || !right) return Number(!left) - Number(!right) || original(a, b)
			return (comparable ? direction * (left.value - right.value) : 0) || original(a, b)
		}
		if (sort === 'score' || sort === 'action') {
			const left = wishlistAdvice(prices[a.appId], analysis[a.appId]?.sources, analysis[a.appId])
			const right = wishlistAdvice(prices[b.appId], analysis[b.appId]?.sources, analysis[b.appId])
			return (
				direction *
					((sort === 'action' ? recommendationPriority(left.action) - recommendationPriority(right.action) || left.action.localeCompare(right.action) : 0) ||
						right.score - left.score ||
						(prices[b.appId]?.discountPercent ?? 0) - (prices[a.appId]?.discountPercent ?? 0)) || original(a, b)
			)
		}
		return direction * original(a, b)
	})
}
