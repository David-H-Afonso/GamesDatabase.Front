import { useTranslation } from 'react-i18next'
import { recommendationPriority, type WishlistSort } from '../wishlistSorting'
import { exportWishlist } from './wishlistExport'
import { adviceLabelKey, providerLabelKey } from './wishlistFormat'
import type { WishlistData } from './useWishlistData'
import { FILTERS, type WishlistView } from './useWishlistView'

/** Export, search, order, filters and the selection actions. */
export function WishlistToolbar({ data, view }: { data: WishlistData; view: WishlistView }) {
	const { t } = useTranslation()
	const { items, prices, analysis, country, active, startingAnalysis, startAnalysis } = data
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
		query,
		activeFilterCount,
		resetFilters,
		setPage,
		visibleItems,
		selectedIds,
		setSelected,
		selectItems,
		allVisibleSelected,
		setPageCheckbox,
	} = view
	return (
		<>
			<header className='steam-wishlist-results-bar'>
				<h3 id='steam-wishlist-results-title'>{t('admin.steam.wishlist.resultsTitle')}</h3>
				<div className='steam-wishlist-actions' role='group' aria-label={t('admin.steam.wishlist.export')}>
					<button
						className='btn btn-secondary btn-sm'
						onClick={() => exportWishlist('json', country, sortedItems, prices, analysis)}
						aria-label={`${t('admin.steam.wishlist.export')} (JSON)`}>
						JSON
					</button>
					<button
						className='btn btn-secondary btn-sm'
						onClick={() => exportWishlist('csv', country, sortedItems, prices, analysis)}
						aria-label={`${t('admin.steam.wishlist.export')} (CSV)`}>
						CSV
					</button>
				</div>
			</header>
			<div className='steam-wishlist-toolbar steam-wishlist-actions'>
				<label className='steam-wishlist-field steam-wishlist-search'>
					{t('admin.steam.wishlist.searchGames')}
					<input
						type='search'
						value={search}
						onChange={(event) => {
							setSearch(event.target.value)
							setPage(0)
						}}
					/>
				</label>
				<label className='steam-wishlist-field'>
					{t('admin.steam.wishlist.sort')}
					<select
						value={sort}
						onChange={(event) => {
							setSort(event.target.value as WishlistSort)
							setDescending(false)
							setPage(0)
						}}>
						<option value='original'>{t('admin.steam.wishlist.sortOriginal')}</option>
						<option value='name'>{t('admin.steam.wishlist.game')}</option>
						<option value='discount'>{t('admin.steam.wishlist.sortDiscount')}</option>
						<option value='price'>{t('admin.steam.wishlist.sortPrice')}</option>
						<option value='steamState'>Steam · {t('admin.steam.wishlist.stateLabel')}</option>
						<option value='akp'>{t('admin.steam.wishlist.sortAkp')}</option>
						<option value='akpState'>AllKeyShop · {t('admin.steam.wishlist.stateLabel')}</option>
						<option value='archivedcatalog'>ArchivedCatalog · {t('admin.steam.wishlist.stateLabel')}</option>
						<option value='appId'>AppID</option>
						<option value='score'>{t('admin.steam.wishlist.sortScore')}</option>
						<option value='action'>{t('admin.steam.wishlist.sortAction')}</option>
					</select>
				</label>
				<button
					className='btn btn-secondary btn-sm'
					aria-label={t('admin.steam.wishlist.reverseSort')}
					aria-pressed={descending}
					onClick={() => {
						setDescending(!descending)
						setPage(0)
					}}>
					{descending ? '↓' : '↑'}
				</button>
				<details className='steam-wishlist-filter-panel'>
					<summary>
						{t('admin.steam.wishlist.filterSources')}
						{activeFilterCount > 0 && ` (${activeFilterCount})`}
					</summary>
					<div className='steam-wishlist-filters steam-wishlist-actions'>
						{FILTERS.map((column, index) => {
							const label = ['Steam', 'AllKeyShop', 'ArchivedCatalog', t('admin.steam.wishlist.recommendation')][index]
							const values = [...new Set(items.map((item) => filterValue(column, item.appId)))]
							if (column === 'action')
								for (const tier of ['superDeal', 'steamOpportunity']) {
									if (!values.includes(tier)) values.push(tier)
								}
							if (filters[column] && !values.includes(filters[column])) values.push(filters[column])
							const text = (value: string) =>
								t(`admin.steam.wishlist.${column === 'action' ? adviceLabelKey(value) : providerLabelKey(value)}`, {
									defaultValue: t('admin.steam.wishlist.states.unknown'),
								})
							return (
								<label key={column} className='steam-wishlist-field'>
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
					</div>
				</details>
			</div>
			<div className='steam-wishlist-selection steam-wishlist-actions'>
				<label className='steam-wishlist-choice'>
					<input
						ref={setPageCheckbox}
						type='checkbox'
						checked={allVisibleSelected}
						disabled={!visibleItems.length}
						onChange={(event) =>
							selectItems(
								visibleItems.map((item) => item.appId),
								event.target.checked
							)
						}
					/>{' '}
					{t('admin.steam.wishlist.selectPage')}
				</label>
				{(query || activeFilterCount > 0) && (
					<button className='btn btn-secondary btn-sm' onClick={resetFilters}>
						{t('admin.steam.wishlist.resetFilters')}
					</button>
				)}
				{selectedIds.length > 0 && (
					<>
						<button className='btn btn-primary btn-sm' disabled={active || startingAnalysis} onClick={() => void startAnalysis(selectedIds)}>
							{t('admin.steam.wishlist.analyzeSelection', { count: selectedIds.length })}
						</button>
						<button className='btn btn-secondary btn-sm' onClick={() => setSelected(new Set())}>
							{t('admin.steam.wishlist.clearSelection')}
						</button>
					</>
				)}
			</div>
		</>
	)
}
