import type { SteamWishlistAnalysisItem, SteamWishlistDecision, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { bestKey } from './bestKey'

/** What a game can be marked as by hand, best first, with the place it takes among the automatic ones. */
export const DECISION_SCORES: Record<string, number> = {
	superDeal: 98,
	steamOpportunity: 89,
	smallBuy: 86,
	keyDeal: 84,
	keyshop: 60,
	available: 55,
	offer: 50,
	wait: 30,
}

/** Key prices move by cents every day; only a real drop asks for a new recommendation. */
const KEY_DROP = 0.95

type Meta = Partial<Pick<SteamWishlistAnalysisItem, 'isDlc' | 'keyPrices' | 'sources'>>
export type DecisionBasis = Pick<SteamWishlistDecision, 'steamMinor' | 'keyMinor' | 'currency' | 'alternative'>

function alternative(meta?: Meta): DecisionBasis['alternative'] {
	const sources = Object.entries(meta?.sources ?? {})
		.filter(([id]) => id !== 'akp')
		.map(([, source]) => source)
	if (sources.some((source) => source?.status === 'ok' && source.alreadyAvailable)) return 'available'
	if (sources.length && sources.every((source) => source && ['noExactMatch', 'manualMissing'].includes(source.reason ?? ''))) return 'missing'
	return 'unknown'
}

/** The prices and availability that a recommendation chosen now would be based on. */
export function decisionBasis(price?: SteamWishlistPrice, meta?: Meta): DecisionBasis {
	const steam = price?.status === 'ok' ? price : undefined
	const key = bestKey(meta?.sources?.akp, meta?.keyPrices, price?.checkedAt)
	const usable = key?.status === 'ok' && !/^steam$/i.test(key.merchant?.trim() ?? '') && (!steam?.currency || key.currency === steam.currency)
	return {
		steamMinor: steam?.isFree ? 0 : steam?.finalMinor,
		keyMinor: usable ? key.finalMinor : undefined,
		currency: steam?.currency ?? (usable ? key.currency : undefined),
		alternative: alternative(meta),
	}
}

/**
 * A choice made by hand stays until Steam or the key gets cheaper, or availability changes.
 * A source that could not be read this time says nothing, so it changes nothing.
 */
export function decisionHolds(decision: SteamWishlistDecision, price?: SteamWishlistPrice, meta?: Meta): boolean {
	const now = decisionBasis(price, meta)
	const comparable = !decision.currency || !now.currency || decision.currency === now.currency
	if (now.steamMinor != null && decision.steamMinor != null && (comparable || now.steamMinor === 0) && now.steamMinor < decision.steamMinor) return false
	if (comparable && now.keyMinor != null) {
		// Without a key back then, a new one matters when it is cheaper than what Steam asked.
		const before = decision.keyMinor ?? decision.steamMinor
		if (before != null && now.keyMinor < before * KEY_DROP) return false
	}
	const before = decision.alternative ?? 'unknown'
	if (now.alternative === 'unknown' || now.alternative === before) return true
	return before === 'unknown' && now.alternative === 'missing'
}
