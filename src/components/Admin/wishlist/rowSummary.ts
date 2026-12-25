import type { SteamWishlistAnalysisItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { providerState, SALE_DAYS, wishlistAdvice } from '../wishlistSorting'
import { sourceLinks } from './sourceLinks'

/** Recommendations that mean "buying it now makes sense". */
export const BUY_ACTIONS = ['superDeal', 'steamOpportunity', 'smallBuy', 'keyDeal', 'free']
const CAUTION = ['reviewGift', 'reviewArchivedCatalog', 'reviewKey', 'verifySources', 'archivedcatalogUnavailable', 'checking', 'recheck', 'beenCheaper']

type Money = { minor: number; currency: string }

export type RowSummary = {
	action: string
	tone: 'buy' | 'caution' | 'quiet'
	/** Nothing has been looked up for this game yet. */
	unchecked: boolean
	free: boolean
	steam?: Money
	discount: number
	/** Why there is no Steam price. */
	missing?: 'unavailable' | 'error' | 'unknown'
	/** Date of a Steam price that is no longer recent. */
	staleSince?: string
	/** Lowest Steam price seen over more than one day. */
	observedLow?: Money
	/** A key from another shop; Steam's own offer on AllKeyShop is not one. */
	key?: Money
	merchant?: string
	keyUrl?: string
	keyState: string
	/** Which price the recommendation is about. */
	best?: 'steam' | 'key'
	/** The ArchivedCatalog archive of a game, when one was found. */
	archive?: { size?: string; languages?: string; pageUrl?: string; archivelinks: string[] }
	archiveState: string
	variant: boolean
	provisional: boolean
	onlineAlternative: boolean
}

const money = (minor?: number, currency?: string): Money | undefined => (minor != null && currency ? { minor, currency } : undefined)

/** What one row shows. The recommendation itself comes from `wishlistAdvice`. */
export function rowSummary(price: SteamWishlistPrice | undefined, analysis: SteamWishlistAnalysisItem | undefined, now = Date.now()): RowSummary {
	const { akp, archivedcatalog } = analysis?.sources ?? {}
	const advice = wishlistAdvice(price, analysis?.sources, analysis, now)
	const known = price?.status === 'ok' ? price : undefined
	const free = !!known?.isFree
	const steam = free ? undefined : money(known?.finalMinor, known?.currency)
	const official = /^steam$/i.test(akp?.merchant?.trim() ?? '')
	const key = akp?.status === 'ok' && !official ? money(akp.finalMinor, akp.currency) : undefined
	const buy = BUY_ACTIONS.includes(advice.action)
	const links = !analysis?.isDlc && archivedcatalog?.status === 'ok' ? sourceLinks('', 'archivedcatalog', archivedcatalog) : undefined
	return {
		action: advice.action,
		tone: buy ? 'buy' : CAUTION.includes(advice.action) ? 'caution' : 'quiet',
		unchecked: !price && !akp && !archivedcatalog,
		free,
		steam,
		discount: known?.discountPercent ?? 0,
		missing: !price || free || steam ? undefined : price.status === 'ok' ? 'unavailable' : price.status,
		staleSince: price && now - Date.parse(price.checkedAt) > SALE_DAYS * 86_400_000 ? price.checkedAt : undefined,
		observedLow: money(known?.observedLowMinor, known?.currency),
		key,
		merchant: key ? akp?.merchant : undefined,
		keyUrl: key ? sourceLinks('', 'akp', akp).pageUrl : undefined,
		keyState: official ? 'official' : providerState(akp),
		best: buy ? (advice.action === 'keyDeal' ? 'key' : 'steam') : undefined,
		archive: links && { size: links.archive?.size, languages: links.archive?.languages, pageUrl: links.pageUrl, archivelinks: links.archivelinks },
		archiveState: analysis?.isDlc ? 'dlc' : providerState(archivedcatalog),
		variant: !analysis?.isDlc && providerState(archivedcatalog) === 'with',
		provisional: !!advice.provisional,
		onlineAlternative: !!advice.alternative,
	}
}
