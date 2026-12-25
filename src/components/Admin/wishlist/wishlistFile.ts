export type ImportItem = { appId: number; name: string; position: number }
export type WishlistFile = { items: ImportItem[]; steamId?: string; complete?: boolean; analysisCountry?: string }

export function parseWishlistFile(text: string): WishlistFile {
	const root: unknown = JSON.parse(text)
	const analysisCountry =
		root && typeof root === 'object' && 'exportedAt' in root && 'country' in root && typeof root.country === 'string' && /^[A-Z]{2}$/.test(root.country) ? root.country : undefined
	const source = Array.isArray(root) ? root : root && typeof root === 'object' && 'items' in root ? (root as { items: unknown }).items : null
	if (!Array.isArray(source) || source.length > 2000) throw new Error('invalid')
	const items = source.map((value, index) => {
		if (!value || typeof value !== 'object') throw new Error('invalid')
		const item = value as Record<string, unknown>
		const appId = Number(item.appId ?? item.AppID)
		const name = typeof item.title === 'string' ? item.title : typeof item.name === 'string' ? item.name : ''
		if (!Number.isSafeInteger(appId) || appId <= 0 || !name.trim() || name.length > 300) throw new Error('invalid')
		const position = typeof item.position === 'number' && Number.isSafeInteger(item.position) && item.position >= 0 && item.position <= 2147483647 ? item.position : index
		return {
			appId,
			name: name.trim(),
			position,
			...(analysisCountry
				? {
						steam: item.steam,
						akp: item.akp,
						archivedcatalog: item.archivedcatalog,
						isDlc: item.isDlc,
						onlineHeavy: item.onlineHeavy,
					}
				: {}),
		}
	})
	if (new Set(items.map((item) => item.appId)).size !== items.length) throw new Error('invalid')
	if (root && typeof root === 'object' && 'steamId' in root) {
		if (typeof root.steamId !== 'string' || !/^\d{17}$/.test(root.steamId) || !('complete' in root)) throw new Error('invalid')
		return { items, steamId: root.steamId, complete: root.complete === true }
	}
	if (root && typeof root === 'object' && 'exportedAt' in root) return { items, complete: false, analysisCountry }
	return { items }
}
