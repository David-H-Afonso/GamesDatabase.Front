import type { SteamWishlistAnalysisItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { providerState, SALE_DAYS, wishlistAdvice } from '../wishlistSorting'
import { bestKey } from './bestKey'
import { sourceLinks } from './sourceLinks'

/** Recommendations that mean "buying it now makes sense". */
export const BUY_ACTIONS = ['superDeal', 'steamOpportunity', 'smallBuy', 'keyDeal', 'free']
const CAUTION = ['reviewGift', 'reviewArchivedCatalog', 'reviewKey', 'verifySources', 'archivedcatalogUnavailable', 'checking', 'recheck', 'beenCheaper']

type Money = { minor: number; currency: string }
/** An old price, shown with its date because the latest check failed. It never counts for the recommendation. */
type LastPrice = Money & { date: string }

export type RowSummary = {
	action: string
	tone: 'buy' | 'caution' | 'quiet'
	/** Nothing has been looked up for this game yet. */
	unchecked: boolean
	/** The recommendation was chosen by hand. */
	manual: boolean
	free: boolean
	steam?: Money
	discount: number
	/** Why there is no Steam price. */
	missing?: 'unavailable' | 'error' | 'unknown'
	lastSteam?: LastPrice
	/** Date of a Steam price that is no longer recent. */
	staleSince?: string
	/** Lowest Steam price seen over more than one day. */
	observedLow?: Money
	/** The cheapest key of any source; Steam's own offer on AllKeyShop is not one. */
	key?: Money
	lastKey?: LastPrice
	merchant?: string
	keyUrl?: string
	keyState: string
	/** Which price the recommendation is about. */
	best?: 'steam' | 'key'
	/** The ArchivedCatalog archive of a game, when one was found. */
	archive?: { size?: string; pageUrl?: string; archivelinks: string[] }
	archiveState: string
	variant: boolean
	provisional: boolean
	onlineAlternative: boolean
}

const money = (minor?: number, currency?: string): Money | undefined => (minor != null && currency ? { minor, currency } : undefined)

const lastPrice = (minor?: number, currency?: string, date?: string): LastPrice | undefined => (minor && currency && date ? { minor, currency, date } : undefined)

/** What one row shows. The recommendation itself comes from `wishlistAdvice`. */
export function rowSummary(price: SteamWishlistPrice | undefined, analysis: SteamWishlistAnalysisItem | undefined, now = Date.now()): RowSummary {
	const archivedcatalog = analysis?.sources?.archivedcatalog
	const akp = bestKey(analysis?.sources?.akp, analysis?.keyPrices, price?.checkedAt)
	const advice = wishlistAdvice(price, analysis?.sources, analysis, now)
	const known = price?.status === 'ok' ? price : undefined
	const free = !!known?.isFree
	const steam = free ? undefined : money(known?.finalMinor, known?.currency)
	const official = /^steam$/i.test(akp?.merchant?.trim() ?? '')
	const key = akp?.status === 'ok' && !official ? money(akp.finalMinor, akp.currency) : undefined
	// The shop was not read this time, which is not the same as it having no key.
	const unread =
		!!akp && (akp.reason === 'noKeys' ? !!akp.previous : ['blocked', 'unavailable', 'skipped'].includes(akp.status)) && !/^steam$/i.test(akp.previous?.merchant?.trim() ?? '')
	const buy = BUY_ACTIONS.includes(advice.action)
	const links = !analysis?.isDlc && archivedcatalog?.status === 'ok' ? sourceLinks('', 'archivedcatalog', archivedcatalog) : undefined
	return {
		action: advice.action,
		tone: buy ? 'buy' : CAUTION.includes(advice.action) ? 'caution' : 'quiet',
		unchecked: !price && !akp && !archivedcatalog && !advice.manual,
		manual: !!advice.manual,
		free,
		steam,
		discount: known?.discountPercent ?? 0,
		missing: !price || free || steam ? undefined : price.status === 'ok' ? 'unavailable' : price.status,
		lastSteam: known ? undefined : lastPrice(price?.lastKnownMinor, price?.lastKnownCurrency, price?.lastKnownAt),
		staleSince: price && now - Date.parse(price.checkedAt) > SALE_DAYS * 86_400_000 ? price.checkedAt : undefined,
		observedLow: money(known?.observedLowMinor, known?.currency),
		key,
		lastKey: unread ? lastPrice(akp.previous?.finalMinor, akp.previous?.currency, akp.previous?.checkedAt) : undefined,
		merchant: key ? akp?.merchant : unread ? akp.previous?.merchant : undefined,
		keyUrl: key ? sourceLinks('', 'akp', akp).pageUrl : undefined,
		keyState: official ? 'official' : providerState(akp),
		best: buy ? (advice.action === 'keyDeal' ? 'key' : 'steam') : undefined,
		archive: links && { size: links.archive?.size, pageUrl: links.pageUrl, archivelinks: links.archivelinks },
		archiveState: analysis?.isDlc ? 'dlc' : providerState(archivedcatalog),
		variant: !analysis?.isDlc && providerState(archivedcatalog) === 'with',
		provisional: !!advice.provisional,
		onlineAlternative: !!advice.alternative,
	}
}
