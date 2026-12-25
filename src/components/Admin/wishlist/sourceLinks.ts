import type { SteamWishlistBrowserObservation } from '@/services/SteamService/SteamService'

const MAGNET = /^magnet:\?xt=urn:btih:(?:[a-fA-F0-9]{40}|[A-Za-z2-7]{32})(?:&[!-~]*)?$/

/** Where a provider can be opened for one game. Magnets only for repacks without a hypervisor. */
export function sourceLinks(gameName: string, provider: 'akp' | 'fitgirl', observation?: SteamWishlistBrowserObservation) {
	const query = encodeURIComponent(gameName)
	const searchUrl = provider === 'akp' ? `https://www.allkeyshop.com/blog/products/?search_name=${query}` : `https://fitgirl-repacks.site/?s=${query}`
	const source = observation ?? { status: 'unknown' as const }
	const pageUrl = source.sourceUrl && (source.status === 'ok' || source.correctionSource === 'manual') ? source.sourceUrl : undefined
	const repack = source.status === 'ok' && source.catalogSource === 'fitgirlDaily' ? source.repackDetails : undefined
	const magnets =
		source.hypervisor === 'without' || source.hypervisor === 'standard' ? (repack?.magnets ?? (repack?.magnet ? [repack.magnet] : [])).filter((link) => MAGNET.test(link)) : []
	return { searchUrl, pageUrl, repack, magnets }
}
