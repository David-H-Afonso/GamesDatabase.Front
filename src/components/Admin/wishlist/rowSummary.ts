import type { SteamWishlistAnalysisItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { providerState, wishlistAdvice } from '../wishlistSorting'
import { sourceLinks } from './sourceLinks'

/** Recommendations that mean "buying it now makes sense". */
export const BUY_ACTIONS = ['superDeal', 'steamOpportunity', 'buy', 'free', 'keyshop']
const CAUTION = ['reviewGift', 'reviewArchivedCatalog', 'reviewKey', 'verifySources', 'archivedcatalogUnavailable', 'checking']
const STALE_AFTER_DAYS = 30

export type RowSummary = {
	action: string
	tone: 'buy' | 'caution' | 'neutral' | 'quiet'
	/** Nothing has been looked up for this game yet. */
	unchecked: boolean
	/** The price to act on, when one is known. */
	price?: { minor: number; currency: string }
	free: boolean
	/** Where that price is: Steam or a key shop. */
	shop?: 'steam' | 'key'
	merchant?: string
	discount: number
	/** The Steam price, when the headline price is from somewhere else. */
	steamPrice?: { minor: number; currency: string }
	/** Why there is no Steam price. */
	missing?: 'unavailable' | 'error' | 'unknown'
	/** Date of a Steam price that is no longer recent. */
	staleSince?: string
	/** Lowest Steam price seen over more than one day. */
	observedLow?: { minor: number; currency: string }
	/** The key shop price, when the headline price is Steam's. */
	keyPrice?: { minor: number; currency: string }
	/** The ArchivedCatalog archive of a game, when one was found. */
	archive?: { size?: string; languages?: string; pageUrl?: string; archivelinks: string[] }
	variant: boolean
	provisional: boolean
	onlineAlternative: boolean
}

/** What one row shows. The recommendation itself comes from `wishlistAdvice`. */
export function rowSummary(price: SteamWishlistPrice | undefined, analysis: SteamWishlistAnalysisItem | undefined, now = Date.now()): RowSummary {
	const sources = analysis?.sources
	const advice = wishlistAdvice(price, sources, analysis)
	const unchecked = !price && !Object.keys(sources ?? {}).length
	const free = price?.status === 'ok' && !!price.isFree
	const amount = price?.status === 'ok' && price.finalMinor != null && price.currency ? { minor: price.finalMinor, currency: price.currency } : undefined
	const key = advice.action === 'keyshop' && sources?.akp?.status === 'ok' && sources.akp.finalMinor != null && sources.akp.currency ? sources.akp : undefined
	const missing = !price || free || amount ? undefined : price.status === 'ok' ? 'unavailable' : price.status
	const tone = BUY_ACTIONS.includes(advice.action) ? 'buy' : CAUTION.includes(advice.action) ? 'caution' : ['available', 'offer'].includes(advice.action) ? 'neutral' : 'quiet'
	const akp = sources?.akp?.status === 'ok' && sources.akp.finalMinor != null && sources.akp.currency ? { minor: sources.akp.finalMinor, currency: sources.akp.currency } : undefined
	const low = price?.status === 'ok' && price.observedLowMinor != null && price.currency ? { minor: price.observedLowMinor, currency: price.currency } : undefined
	const archivedcatalog = !analysis?.isDlc && sources?.archivedcatalog?.status === 'ok' ? sourceLinks('', 'archivedcatalog', sources.archivedcatalog) : undefined
	return {
		action: advice.action,
		tone,
		unchecked,
		price: key ? { minor: key.finalMinor!, currency: key.currency! } : amount,
		free,
		shop: key ? 'key' : amount || free ? 'steam' : undefined,
		merchant: key?.merchant,
		discount: !key && price?.status === 'ok' ? (price.discountPercent ?? 0) : 0,
		steamPrice: key ? amount : undefined,
		missing,
		staleSince: price && now - Date.parse(price.checkedAt) > STALE_AFTER_DAYS * 86_400_000 ? price.checkedAt : undefined,
		observedLow: key ? undefined : low,
		keyPrice: key ? undefined : akp,
		archive: archivedcatalog && { size: archivedcatalog.archive?.size, languages: archivedcatalog.archive?.languages, pageUrl: archivedcatalog.pageUrl, archivelinks: archivedcatalog.archivelinks },
		variant: !analysis?.isDlc && providerState(sources?.archivedcatalog) === 'with',
		provisional: !!advice.provisional,
		onlineAlternative: !!advice.alternative,
	}
}
