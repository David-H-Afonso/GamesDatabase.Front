import type { HomeRow } from '@/models/api/Collection'

/** What the last Home looked like, without its games: enough to hold its place while it loads. */
export interface HomeShapeRow {
	kind: 'lead' | 'summary' | HomeRow['presentation']
	title: string
	count: number
}

const key = (userId?: number) => `gdb.home-shape.${userId ?? 'guest'}`
const kinds = ['lead', 'summary', 'covers', 'cards', 'row']
const usual: HomeShapeRow[] = [
	{ kind: 'lead', title: '', count: 4 },
	{ kind: 'covers', title: '', count: 8 },
]

export const readHomeShape = (userId?: number): HomeShapeRow[] => {
	try {
		const rows = JSON.parse(localStorage.getItem(key(userId)) ?? '[]') as HomeShapeRow[]
		const valid = Array.isArray(rows) ? rows.filter((row) => kinds.includes(row?.kind) && typeof row.title === 'string' && Number.isInteger(row.count)) : []
		return valid.length ? valid : usual
	} catch {
		return usual
	}
}

export const saveHomeShape = (userId: number | undefined, rows: HomeShapeRow[]) => {
	try {
		localStorage.setItem(key(userId), JSON.stringify(rows.slice(0, 5)))
	} catch {
		/* Only a hint for the next load. */
	}
}
