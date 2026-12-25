import type { SteamWishlistBrowserObservation } from '@/services/SteamService/SteamService'

const archivelink = /^archivelink:\?xt=urn:archiveid:(?:[a-fA-F0-9]{40}|[A-Za-z2-7]{32})(?:&[!-~]*)?$/

/** Where a provider can be opened for one game. ArchiveLinks only for archives without a variant. */
export function sourceLinks(gameName: string, provider: 'akp' | 'archivedcatalog', observation?: SteamWishlistBrowserObservation) {
	const query = encodeURIComponent(gameName)
	const searchUrl = provider === 'akp' ? `https://www.allkeyshop.com/blog/products/?search_name=${query}` : `https://archived-source.invalid/?s=${query}`
	const source = observation ?? { status: 'unknown' as const }
	const pageUrl = source.sourceUrl && (source.status === 'ok' || source.correctionSource === 'manual') ? source.sourceUrl : undefined
	const archive = source.status === 'ok' && source.catalogSource === 'archivedcatalogDaily' ? source.archiveDetails : undefined
	const archivelinks =
		source.variant === 'without' || source.variant === 'standard' ? (archive?.archivelinks ?? (archive?.archivelink ? [archive.archivelink] : [])).filter((link) => archivelink.test(link)) : []
	return { searchUrl, pageUrl, archive, archivelinks }
}
