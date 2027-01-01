import { useEffect, useState } from 'react'
import type { SteamWishlistAnalysisItem, SteamWishlistItem, SteamWishlistPrice, SteamWishlistSource } from '@/services/SteamService/SteamService'
import { providerState, sortWishlist, wishlistAdvice, type WishlistSort } from '../wishlistSorting'
import { BUY_ACTIONS } from './rowSummary'

export const PAGE_SIZES = [25, 50, 100, 200]
/** Orders whose natural start is the highest value. */
const HIGH_FIRST: WishlistSort[] = ['discount', 'score', 'action']
export const FILTERS = ['steam', 'akp', 'action'] as const

type Filters = Partial<Record<string, string>>
type Kept = { sort: WishlistSort; descending: boolean; filters: Filters; onlyBuys: boolean; page: number; pageSize: number; search: string }
export const VIEW_KEY = 'gdb.wishlist.view'
const kept = (): Partial<Kept> => {
	try {
		return JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? '{}') as Partial<Kept>
	} catch {
		return {}
	}
}

/** Order, filters, pages and selection of the list. All but the selection last while the tab is open, to come back to the same place. */
export function useWishlistView(
	items: SteamWishlistItem[],
	prices: Record<number, SteamWishlistPrice>,
	analysis: Record<number, SteamWishlistAnalysisItem>,
	sources: SteamWishlistSource[] = []
) {
	const [saved] = useState(kept)
	const [sort, setSort] = useState<WishlistSort>(saved.sort ?? 'score')
	const [descending, setDescending] = useState(saved.descending ?? false)
	const [filters, setFilters] = useState<Filters>(saved.filters ?? {})
	const [onlyBuys, setOnlyBuys] = useState(saved.onlyBuys ?? false)
	const [selected, setSelected] = useState<Set<number>>(new Set())
	const [page, setPage] = useState(saved.page ?? 0)
	const [pageSize, setPageSize] = useState(saved.pageSize ?? 50)
	const [search, setSearch] = useState(saved.search ?? '')
	useEffect(() => {
		try {
			sessionStorage.setItem(VIEW_KEY, JSON.stringify({ sort, descending, filters, onlyBuys, page, pageSize, search } satisfies Kept))
		} catch {
			/* Without storage the list just starts afresh. */
		}
	}, [sort, descending, filters, onlyBuys, page, pageSize, search])
	const sortedItems = sortWishlist(items, prices, sort, analysis, descending)
	const adviceFor = (id: number) => wishlistAdvice(prices[id], analysis[id]?.sources, analysis[id])
	const columns = [...FILTERS, ...sources.map((source) => source.id)]
	const filterValue = (column: string, id: number) => {
		if (column === 'steam') return prices[id]?.status ?? 'unchecked'
		if (column === 'action') return adviceFor(id).action
		return providerState(analysis[id]?.sources?.[column])
	}
	const query = search.trim().toLocaleLowerCase()
	const activeFilterCount = columns.filter((column) => filters[column]).length
	const buyCount = items.filter((item) => BUY_ACTIONS.includes(adviceFor(item.appId).action)).length
	const filteredItems = sortedItems.filter(
		(item) =>
			(!query || item.name.toLocaleLowerCase().includes(query) || String(item.appId) === query) &&
			(!onlyBuys || BUY_ACTIONS.includes(adviceFor(item.appId).action)) &&
			columns.every((column) => !filters[column] || filters[column] === filterValue(column, item.appId))
	)
	const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize))
	const visiblePage = Math.min(page, pageCount - 1)
	const firstRow = visiblePage * pageSize
	const visibleItems = filteredItems.slice(firstRow, firstRow + pageSize)
	const selectedIds = items.filter((item) => selected.has(item.appId)).map((item) => item.appId)
	const allVisibleSelected = visibleItems.length > 0 && visibleItems.every((item) => selected.has(item.appId))
	const someVisibleSelected = !allVisibleSelected && visibleItems.some((item) => selected.has(item.appId))
	const setPageCheckbox = (input: HTMLInputElement | null) => {
		if (input) input.indeterminate = someVisibleSelected
	}
	const resetFilters = () => {
		setFilters({})
		setSearch('')
		setOnlyBuys(false)
		setPage(0)
	}
	const selectItems = (ids: number[], checked: boolean) =>
		setSelected((current) => {
			const next = new Set(current)
			for (const id of ids) {
				if (checked) next.add(id)
				else next.delete(id)
			}
			return next
		})
	const changeSort = (column: WishlistSort) => {
		setDescending(sort === column && !descending)
		setSort(column)
		setPage(0)
	}

	return {
		sort,
		setSort,
		descending,
		highFirst: HIGH_FIRST.includes(sort) !== descending,
		setDescending,
		changeSort,
		sortedItems,
		filterValue,
		filters,
		setFilters,
		onlyBuys,
		setOnlyBuys,
		buyCount,
		search,
		setSearch,
		query,
		activeFilterCount,
		resetFilters,
		filteredItems,
		page,
		setPage,
		pageSize,
		setPageSize,
		pageCount,
		visiblePage,
		firstRow,
		visibleItems,
		selected,
		setSelected,
		selectedIds,
		selectItems,
		allVisibleSelected,
		setPageCheckbox,
	}
}

export type WishlistView = ReturnType<typeof useWishlistView>
