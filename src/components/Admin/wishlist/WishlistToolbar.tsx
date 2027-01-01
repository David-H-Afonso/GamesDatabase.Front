import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { recommendationPriority, type WishlistSort } from '../wishlistSorting'
import type { WishlistData } from './useWishlistData'
import { FILTERS, type WishlistView } from './useWishlistView'
import { exportWishlist } from './wishlistExport'
import { adviceLabelKey, providerLabelKey } from './wishlistFormat'
import { WishlistMenu } from './WishlistMenu'

const SORTS: [WishlistSort, string][] = [
	['score', 'admin.steam.wishlist.sortScore'],
	['discount', 'admin.steam.wishlist.sortDiscount'],
	['price', 'admin.steam.wishlist.sortPrice'],
	['akp', 'admin.steam.wishlist.sortAkp'],
	['low', 'admin.steam.wishlist.sortLow'],
	['name', 'admin.steam.wishlist.sortName'],
	['original', 'admin.steam.wishlist.sortOriginal'],
	['action', 'admin.steam.wishlist.sortAction'],
	['steamState', 'admin.steam.wishlist.sortSteamState'],
	['akpState', 'admin.steam.wishlist.sortAkpState'],
	['appId', 'admin.steam.wishlist.sortAppId'],
]
const AMOUNTS: WishlistSort[] = ['discount', 'price', 'akp', 'low']

interface Props {
	data: WishlistData
	view: WishlistView
	selecting: boolean
	onSelecting: (selecting: boolean) => void
}

/** Analysis is the one primary action; everything else about the whole list is in the menu. */
export function WishlistActions({ data, view, onImport, onDealForge }: { data: WishlistData; view: WishlistView; onImport: () => void; onDealForge: () => void }) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const {
		items,
		ownedCount,
		showOwned,
		setShowOwned,
		prices,
		analysis,
		country,
		active,
		loading,
		startingAnalysis,
		startAnalysis,
		job,
		combined,
		browserSources,
		setBrowserSources,
	} = data
	const download = (format: 'json' | 'csv') => exportWishlist(format, country, view.sortedItems, prices, analysis, data.sources)
	return (
		<div className='wl-actions'>
			<button
				type='button'
				className='gdb-button gdb-button--primary'
				disabled={loading || !items.length || showOwned || startingAnalysis || active}
				onClick={() => void startAnalysis()}>
				{startingAnalysis ? t('admin.steam.wishlist.analysisStarting') : t('admin.steam.wishlist.analyzeAll')}
			</button>
			<WishlistMenu
				label={t('admin.steam.wishlist.moreList')}
				entries={[
					{ label: t('admin.steam.wishlist.importTitle'), onSelect: onImport },
					...(browserSources || combined || job ? [{ label: t('admin.steam.wishlist.pairTitle'), onSelect: onDealForge }] : []),
					{ label: t('admin.steam.wishlist.browserSources'), checked: browserSources, disabled: active, onSelect: () => setBrowserSources(!browserSources) },
					...(ownedCount
						? [{ label: t('admin.steam.wishlist.showOwned', { count: ownedCount }), checked: showOwned, onSelect: () => (setShowOwned(!showOwned), view.setPage(0)) }]
						: []),
					{
						label: t('admin.steam.wishlist.exportList'),
						entries: [
							{ label: t('admin.steam.wishlist.exportJson'), onSelect: () => download('json') },
							{ label: t('admin.steam.wishlist.exportCsv'), onSelect: () => download('csv') },
						],
					},
					{ label: t('admin.steam.wishlist.steamAccount'), onSelect: () => navigate('/admin/steam') },
				]}
			/>
		</div>
	)
}

/** Search, what to show and in which order. */
export function WishlistToolbar({ data, view, selecting, onSelecting }: Props) {
	const { t, i18n } = useTranslation()
	const [filtersOpen, setFiltersOpen] = useState(false)
	const { items } = data
	const { sort, setSort, descending, setDescending, highFirst, filterValue, filters, setFilters, search, setSearch, activeFilterCount, onlyBuys, setOnlyBuys, buyCount, setPage } =
		view
	const [first, reversed] = AMOUNTS.includes(sort) || sort.startsWith('size:')
		? sort === 'discount'
			? ['highFirst', 'lowFirst']
			: ['lowFirst', 'highFirst']
		: ['score', 'action'].includes(sort)
			? ['bestFirst', 'bestLast']
			: sort === 'name'
				? ['aToZ', 'zToA']
				: ['orderNormal', 'orderReversed']
	const direction = descending ? reversed : first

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
					{data.sources.flatMap((source) => [
						<option key={`source:${source.id}`} value={`source:${source.id}`}>
							{source.name} — {t('admin.steam.wishlist.sortState')}
						</option>,
						<option key={`size:${source.id}`} value={`size:${source.id}`}>
							{source.name} — {t('admin.steam.wishlist.sortSize')}
						</option>,
					])}
				</select>
				<button
					type='button'
					className='gdb-button'
					aria-label={`${t('admin.steam.wishlist.reverseSort')}: ${t(`admin.steam.wishlist.${direction}`)}`}
					onClick={() => {
						setDescending(!descending)
						setPage(0)
					}}>
					<CollectionIcon name={highFirst ? 'down' : 'up'} />
					<span className='wl-label'>{t(`admin.steam.wishlist.${direction}`)}</span>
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
			{filtersOpen && (
				<div className='wl-filters'>
					{[...FILTERS, ...data.sources.map((source) => source.id)].map((column) => {
						const module = data.sources.find((source) => source.id === column)
						const label = column === 'steam' ? 'Steam' : column === 'akp' ? 'AllKeyShop' : column === 'action' ? t('admin.steam.wishlist.recommendation') : module?.name
						const values = [...new Set(items.map((item) => filterValue(column, item.appId)))]
						if (column === 'action')
							for (const tier of ['superDeal', 'steamOpportunity', 'smallBuy', 'keyDeal']) {
								if (!values.includes(tier)) values.push(tier)
							}
						if (filters[column] && !values.includes(filters[column])) values.push(filters[column])
						const text = (value: string) => {
							const badge = module?.badges.find((entry) => entry.id === value)
							if (badge) return i18n.language.toLowerCase().startsWith('es') ? badge.labelEs : badge.labelEn
							return t(`admin.steam.wishlist.${column === 'action' ? adviceLabelKey(value) : providerLabelKey(value)}`, {
								defaultValue: t('admin.steam.wishlist.states.unknown'),
							})
						}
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
