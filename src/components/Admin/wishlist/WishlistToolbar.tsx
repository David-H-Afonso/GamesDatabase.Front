import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { recommendationPriority, type WishlistSort } from '../wishlistSorting'
import type { WishlistData } from './useWishlistData'
import { FILTERS, type WishlistView } from './useWishlistView'
import { exportWishlist } from './wishlistExport'
import { adviceLabelKey, providerLabelKey } from './wishlistFormat'
import { WishlistMenu } from './WishlistMenu'

const SORTS: [WishlistSort, string][] = [
	['original', 'admin.steam.wishlist.sortOriginal'],
	['score', 'admin.steam.wishlist.sortScore'],
	['action', 'admin.steam.wishlist.sortAction'],
	['discount', 'admin.steam.wishlist.sortDiscount'],
	['price', 'admin.steam.wishlist.sortPrice'],
	['name', 'admin.steam.wishlist.sortName'],
	['akp', 'admin.steam.wishlist.sortAkp'],
	['steamState', 'admin.steam.wishlist.sortSteamState'],
	['akpState', 'admin.steam.wishlist.sortAkpState'],
	['archivedcatalog', 'admin.steam.wishlist.sortArchivedCatalogState'],
	['appId', 'admin.steam.wishlist.sortAppId'],
]

interface Props {
	data: WishlistData
	view: WishlistView
	selecting: boolean
	onSelecting: (selecting: boolean) => void
	onImport: () => void
	onDealForge: () => void
}

/** Search, what to show and in which order; analysis is the one primary action. */
export function WishlistToolbar({ data, view, selecting, onSelecting, onImport, onDealForge }: Props) {
	const { t } = useTranslation()
	const [filtersOpen, setFiltersOpen] = useState(false)
	const { items, prices, analysis, country, active, loading, startingAnalysis, startAnalysis, job, combined, browserSources, setBrowserSources } = data
	const {
		sort,
		setSort,
		descending,
		setDescending,
		sortedItems,
		filterValue,
		filters,
		setFilters,
		search,
		setSearch,
		activeFilterCount,
		onlyBuys,
		setOnlyBuys,
		buyCount,
		setPage,
	} = view
	const download = (format: 'json' | 'csv') => exportWishlist(format, country, sortedItems, prices, analysis)

	return (
		<div
			className='wl-toolbar'
			onKeyDown={(event) => {
				if (event.key === 'Escape' && filtersOpen) {
					setFiltersOpen(false)
					event.currentTarget.querySelector<HTMLElement>('.wl-filter-toggle')?.focus()
				}
			}}>
			<input
				className='wl-search'
				type='search'
				value={search}
				aria-label={t('admin.steam.wishlist.searchGames')}
				placeholder={t('admin.steam.wishlist.searchPlaceholder', { count: items.length })}
				onChange={(event) => {
					setSearch(event.target.value)
					setPage(0)
				}}
			/>
			<div className='wl-segment' role='group' aria-label={t('admin.steam.wishlist.show')}>
				{[false, true].map((buys) => (
					<button
						key={String(buys)}
						type='button'
						aria-pressed={onlyBuys === buys}
						onClick={() => {
							setOnlyBuys(buys)
							setPage(0)
						}}>
						{t(buys ? 'admin.steam.wishlist.showBuys' : 'admin.steam.wishlist.showAll')}
						<span>{buys ? buyCount : items.length}</span>
					</button>
				))}
			</div>
			<div className='wl-sort'>
				<select
					aria-label={t('admin.steam.wishlist.sort')}
					value={sort}
					onChange={(event) => {
						setSort(event.target.value as WishlistSort)
						setDescending(false)
						setPage(0)
					}}>
					{SORTS.map(([value, label]) => (
						<option key={value} value={value}>
							{t(label)}
						</option>
					))}
				</select>
				<button
					type='button'
					className='gdb-icon-button'
					aria-label={t('admin.steam.wishlist.reverseSort')}
					aria-pressed={descending}
					onClick={() => {
						setDescending(!descending)
						setPage(0)
					}}>
					<CollectionIcon name='sort' />
				</button>
			</div>
			<button type='button' className='gdb-button wl-filter-toggle' aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
				<CollectionIcon name='filter' />
				<span className='wl-label'>{t('admin.steam.wishlist.filters')}</span>
				{activeFilterCount > 0 && <span>{activeFilterCount}</span>}
			</button>
			<button type='button' className='gdb-icon-button' aria-label={t('admin.steam.wishlist.selectMode')} aria-pressed={selecting} onClick={() => onSelecting(!selecting)}>
				<CollectionIcon name='select' />
			</button>
			<div className='wl-toolbar__main'>
				<button type='button' className='gdb-button gdb-button--primary' disabled={loading || !items.length || startingAnalysis || active} onClick={() => void startAnalysis()}>
					{startingAnalysis ? t('admin.steam.wishlist.analysisStarting') : t('admin.steam.wishlist.analyzeAll')}
				</button>
				<WishlistMenu
					label={t('admin.steam.wishlist.moreList')}
					entries={[
						{ label: t('admin.steam.wishlist.importTitle'), onSelect: onImport },
						...(browserSources || combined || job ? [{ label: t('admin.steam.wishlist.pairTitle'), onSelect: onDealForge }] : []),
						{ label: t('admin.steam.wishlist.browserSources'), checked: browserSources, disabled: active, onSelect: () => setBrowserSources(!browserSources) },
						{ label: t('admin.steam.wishlist.exportJson'), onSelect: () => download('json') },
						{ label: t('admin.steam.wishlist.exportCsv'), onSelect: () => download('csv') },
					]}
				/>
			</div>
			{filtersOpen && (
				<div className='wl-filters'>
					{FILTERS.map((column, index) => {
						const label = ['Steam', 'AllKeyShop', 'ArchivedCatalog', t('admin.steam.wishlist.recommendation')][index]
						const values = [...new Set(items.map((item) => filterValue(column, item.appId)))]
						if (column === 'action')
							for (const tier of ['superDeal', 'steamOpportunity']) {
								if (!values.includes(tier)) values.push(tier)
							}
						if (filters[column] && !values.includes(filters[column])) values.push(filters[column])
						const text = (value: string) =>
							t(`admin.steam.wishlist.${column === 'action' ? adviceLabelKey(value) : providerLabelKey(value)}`, { defaultValue: t('admin.steam.wishlist.states.unknown') })
						return (
							<label key={column}>
								{label}
								<select
									value={filters[column] ?? ''}
									onChange={(event) => {
										setFilters({ ...filters, [column]: event.target.value })
										setPage(0)
									}}>
									<option value=''>{t('admin.steam.wishlist.allStates')}</option>
									{values
										.sort((a, b) => (column === 'action' ? recommendationPriority(a) - recommendationPriority(b) : 0) || text(a).localeCompare(text(b)))
										.map((value) => (
											<option key={value} value={value}>
												{text(value)}
											</option>
										))}
								</select>
							</label>
						)
					})}
					{activeFilterCount > 0 && view.filteredItems.length > 0 && (
						<button type='button' className='gdb-text-button' onClick={view.resetFilters}>
							{t('admin.steam.wishlist.resetFilters')}
						</button>
					)}
				</div>
			)}
		</div>
	)
}
