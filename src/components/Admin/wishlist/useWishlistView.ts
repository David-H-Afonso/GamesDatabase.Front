import { useState } from 'react'
import type { SteamWishlistAnalysisItem, SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { providerState, sortWishlist, wishlistAdvice, type WishlistSort } from '../wishlistSorting'
import { BUY_ACTIONS } from './rowSummary'

export const PAGE_SIZES = [25, 50, 100, 200]
/** Orders whose natural start is the highest value. */
const HIGH_FIRST: WishlistSort[] = ['discount', 'score', 'action']
export const FILTERS = ['steam', 'akp', 'archivedcatalog', 'action'] as const

/** Order, filters, pages and selection of the list; none of it is saved. */
export function useWishlistView(items: SteamWishlistItem[], prices: Record<number, SteamWishlistPrice>, analysis: Record<number, SteamWishlistAnalysisItem>) {
	const [sort, setSort] = useState<WishlistSort>('score')
	const [descending, setDescending] = useState(false)
	const [filters, setFilters] = useState<Partial<Record<(typeof FILTERS)[number], string>>>({})
	const [onlyBuys, setOnlyBuys] = useState(false)
	const [selected, setSelected] = useState<Set<number>>(new Set())
	const [page, setPage] = useState(0)
	const [pageSize, setPageSize] = useState(50)
	const [search, setSearch] = useState('')
	const sortedItems = sortWishlist(items, prices, sort, analysis, descending)
	const adviceFor = (id: number) => wishlistAdvice(prices[id], analysis[id]?.sources, analysis[id])
	const filterValue = (column: (typeof FILTERS)[number], id: number) => {
		if (column === 'steam') return prices[id]?.status ?? 'unchecked'
		if (column === 'action') return adviceFor(id).action
		return providerState(analysis[id]?.sources?.[column])
	}
	const query = search.trim().toLocaleLowerCase()
	const activeFilterCount = FILTERS.filter((column) => filters[column]).length
	const buyCount = items.filter((item) => BUY_ACTIONS.includes(adviceFor(item.appId).action)).length
	const filteredItems = sortedItems.filter(
		(item) =>
			(!query || item.name.toLocaleLowerCase().includes(query) || String(item.appId) === query) &&
			(!onlyBuys || BUY_ACTIONS.includes(adviceFor(item.appId).action)) &&
			FILTERS.every((column) => !filters[column] || filters[column] === filterValue(column, item.appId))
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
		adviceFor,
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
