import type { SteamWishlistAnalysisItem, SteamWishlistBrowserObservation, SteamWishlistSource, SteamWishlistSourceLink } from '@/services/SteamService/SteamService'

const LINK_ID = /^[a-z][a-z0-9-]{0,30}$/
const OPAQUE_LINK = /^([a-z][a-z0-9+.-]{1,23}):([A-Za-z0-9\-._~:/?#[\]@!$&()*+,;=%]+)$/

/** An https address that is safe to open in a new tab. Anything else is ignored. */
export function httpsUrl(value?: string): string | undefined {
	if (!value || value.length > 2048) return undefined
	try {
		const url = new URL(value)
		return url.protocol === 'https:' && !url.username && !url.password && url.host.length > 0 ? value : undefined
	} catch {
		return undefined
	}
}

/**
 * Mirrors the API link rule without keeping its own scheme list: https is always allowed and the
 * API tells the web which other schemes the administrator enabled. Anything else is ignored.
 */
export function validLinkHref(value?: string, allowedSchemes: string[] = ['https']): boolean {
	if (!value || value.length > 2048 || [...value].some((char) => char.charCodeAt(0) <= 0x20 || char.charCodeAt(0) === 0x7f)) return false
	if (httpsUrl(value)) return true
	const match = OPAQUE_LINK.exec(value)
	if (!match || match[1] === 'https') return false
	return allowedSchemes.some((scheme) => scheme.trim().toLowerCase() === match[1])
}

export type SafeSourceLink = { id: string; label: string; href: string; scheme: string; external: boolean; opensApp: boolean }

/** Validated links of a module result, with the label in the language of the page. */
export function moduleLinks(links: SteamWishlistSourceLink[] | undefined, language?: string, allowedSchemes: string[] = ['https']): SafeSourceLink[] {
	if (!Array.isArray(links) || links.length > 20) return []
	const result: SafeSourceLink[] = []
	for (const link of links.slice(0, 20)) {
		if (!link || typeof link !== 'object') continue
		const { id, labelEs, labelEn, href } = link
		if (typeof id !== 'string' || !LINK_ID.test(id) || result.some((entry) => entry.id === id)) continue
		if (typeof labelEs !== 'string' || typeof labelEn !== 'string') continue
		const es = labelEs.trim()
		const en = labelEn.trim()
		if (!es || !en || es.length > 80 || en.length > 80) continue
		if (typeof href !== 'string' || !validLinkHref(href, allowedSchemes)) continue
		const external = httpsUrl(href) !== undefined
		const scheme = external ? 'https' : (OPAQUE_LINK.exec(href)?.[1] ?? '')
		result.push({ id, label: language?.toLowerCase().startsWith('es') ? es : en, href, scheme, external, opensApp: !external })
	}
	return result
}

/** Where a provider can be opened for one game. Only https pages and the public AllKeyShop search exist. */
export function sourceLinks(gameName: string, provider: string, observation?: SteamWishlistBrowserObservation) {
	const searchUrl = provider === 'akp' ? `https://www.allkeyshop.com/blog/products/?search_name=${encodeURIComponent(gameName)}` : undefined
	return { searchUrl, pageUrl: httpsUrl(observation?.sourceUrl) }
}

/** A module that skips DLC does not look up an expansion: it shows as skipped instead. */
export function moduleObservation(
	analysis: Pick<SteamWishlistAnalysisItem, 'isDlc' | 'sources'> | undefined,
	source: Pick<SteamWishlistSource, 'id' | 'skipsDlc'>
): SteamWishlistBrowserObservation | undefined {
	if (analysis?.isDlc && source.skipsDlc) return { status: 'skipped', reason: 'dlc' }
	return analysis?.sources?.[source.id]
}
