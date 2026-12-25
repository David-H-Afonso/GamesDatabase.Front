export interface CatalogDeleteError {
	key: 'admin.crud.inUse' | 'admin.crud.specialInUse' | 'admin.crud.deleteError'
	count?: number
}

/** Why the server refused to delete a catalog entry, from the body it sends back. */
export const catalogDeleteError = (error: unknown): CatalogDeleteError => {
	const text = error instanceof Error ? error.message : String(error)
	let body: { gamesCount?: unknown; statusType?: unknown } | null = null
	try {
		body = JSON.parse(text.slice(text.indexOf('{')))
	} catch {
		/* Not an answer of the server: a network failure, for instance. */
	}
	if (typeof body?.gamesCount === 'number') return { key: 'admin.crud.inUse', count: body.gamesCount }
	if (body?.statusType) return { key: 'admin.crud.specialInUse' }
	return { key: 'admin.crud.deleteError' }
}
