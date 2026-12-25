import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import type { WishlistSort } from '../wishlistSorting'
import { rowSummary } from './rowSummary'
import { sourceLinks } from './sourceLinks'
import type { WishlistData } from './useWishlistData'
import { PAGE_SIZES, type WishlistView } from './useWishlistView'
import { WishlistArt } from './WishlistArt'
import { adviceLabelKey, formatDay, formatPrice } from './wishlistFormat'
import { WishlistMenu, type MenuEntry } from './WishlistMenu'

interface Props {
	data: WishlistData
	view: WishlistView
	selecting: boolean
	onDetail: (item: SteamWishlistItem) => void
	onAdd: (item: SteamWishlistItem) => void
}

export function WishlistList({ data, view, selecting, onDetail, onAdd }: Props) {
	const { t, i18n } = useTranslation()
	const { prices, analysis, active, startingAnalysis, startAnalysis } = data
	const { sort, descending, changeSort, visibleItems, selected, selectItems, allVisibleSelected, setPageCheckbox } = view
	const money = (value: { minor: number; currency: string }) => formatPrice(value.minor, value.currency, i18n.language)

	const heading = (column: WishlistSort, label: string) => (
		<th scope='col' className={`wl-col-${column}`} aria-sort={sort === column ? (descending ? 'descending' : 'ascending') : undefined}>
			<button type='button' onClick={() => changeSort(column)}>
				{label}
				{sort === column && <CollectionIcon name={descending ? 'down' : 'up'} />}
			</button>
		</th>
	)

	const entries = (item: SteamWishlistItem): MenuEntry[] => {
		const sources = analysis[item.appId]?.sources
		const akp = sourceLinks(item.name, 'akp', sources?.akp)
		const archivedcatalog = sourceLinks(item.name, 'archivedcatalog', sources?.archivedcatalog)
		const isDlc = analysis[item.appId]?.isDlc
		return [
			{ label: t('admin.steam.wishlist.details'), onSelect: () => onDetail(item) },
			{ label: t('admin.steam.wishlist.analyzeOne'), onSelect: () => void startAnalysis(item.appId), disabled: active || startingAnalysis },
			{ label: t('admin.steam.wishlist.openPage', { provider: 'Steam' }), href: prices[item.appId]?.sourceUrl ?? `https://store.steampowered.com/app/${item.appId}/` },
			{ label: t(akp.pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: 'AllKeyShop' }), href: akp.pageUrl ?? akp.searchUrl },
			...(isDlc
				? []
				: [
						{ label: t(archivedcatalog.pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: 'ArchivedCatalog' }), href: archivedcatalog.pageUrl ?? archivedcatalog.searchUrl },
						...archivedcatalog.archivelinks.map((href, index) => ({ label: `${t('admin.steam.wishlist.downloadArchive')}${archivedcatalog.archivelinks.length > 1 ? ` ${index + 1}` : ''}`, href })),
					]),
		]
	}

	return (
		<table className='wl-table' role='table' data-selecting={selecting || undefined} aria-label={t('admin.steam.wishlist.resultsTitle')}>
			<thead role='rowgroup'>
				<tr role='row'>
					{selecting && (
						<th scope='col' className='wl-col-select'>
							<label>
								<input
									ref={setPageCheckbox}
									type='checkbox'
									aria-label={t('admin.steam.wishlist.selectPage')}
									checked={allVisibleSelected}
									onChange={(event) =>
										view.selectItems(
											visibleItems.map((item) => item.appId),
											event.target.checked
										)
									}
								/>
							</label>
						</th>
					)}
					<th scope='col' className='wl-col-art' aria-hidden='true' />
					{heading('name', t('admin.steam.wishlist.game'))}
					{heading('price', t('admin.steam.wishlist.priceColumn'))}
					<th scope='col' className='wl-col-where'>
						{t('admin.steam.wishlist.where')}
					</th>
					{heading('action', t('admin.steam.wishlist.recommendation'))}
					<th scope='col' className='wl-col-actions'>
						<span className='sr-only'>{t('admin.steam.wishlist.actions')}</span>
					</th>
				</tr>
			</thead>
			<tbody role='rowgroup'>
				{visibleItems.map((item) => {
					const row = rowSummary(prices[item.appId], analysis[item.appId])
					const where = row.shop === 'key' ? t('admin.steam.wishlist.keyAt', { merchant: row.merchant ?? 'AllKeyShop' }) : row.shop === 'steam' ? 'Steam' : ''
					return (
						<tr key={item.appId} role='row' data-tone={row.tone} data-unchecked={row.unchecked || undefined} data-selected={selected.has(item.appId) || undefined}>
							{selecting && (
								<td role='cell' className='wl-col-select'>
									<label>
										<input
											type='checkbox'
											checked={selected.has(item.appId)}
											aria-label={t('admin.steam.wishlist.selectGame', { name: item.name })}
											onChange={(event) => selectItems([item.appId], event.target.checked)}
										/>
									</label>
								</td>
							)}
							<td role='cell' className='wl-col-art'>
								<WishlistArt appId={item.appId} name={item.name} />
							</td>
							<td role='cell' className='wl-col-name'>
								<button type='button' className='wl-name' title={item.name} aria-haspopup='dialog' onClick={() => onDetail(item)}>
									{item.name}
								</button>
								{analysis[item.appId]?.isDlc && <small>DLC</small>}
								{row.archive && (
									<span className='wl-archive'>
										{row.archive.pageUrl ? (
											<a href={row.archive.pageUrl} target='_blank' rel='noreferrer'>
												Archive ArchivedCatalog
											</a>
										) : (
											<span>Archive ArchivedCatalog</span>
										)}
										{[row.archive.size, row.archive.languages].filter(Boolean).map((value) => (
											<span key={value}>{value}</span>
										))}
										{row.archive.archivelinks.map((href, index, all) => (
											<a
												key={href}
												className='wl-archivelink'
												href={href}
												aria-label={`${t('admin.steam.wishlist.downloadArchive')}${all.length > 1 ? ` ${index + 1}` : ''}: ${item.name}`}>
												ArchiveLink{all.length > 1 && ` ${index + 1}`}
											</a>
										))}
									</span>
								)}
							</td>
							<td role='cell' className='wl-col-price'>
								{row.free ? (
									<strong>{t('admin.steam.wishlist.free')}</strong>
								) : row.price ? (
									<>
										<strong>{money(row.price)}</strong>
										{row.discount > 0 && <span className='wl-discount'>−{row.discount} %</span>}
									</>
								) : null}
							</td>
							<td role='cell' className='wl-col-where'>
								{row.unchecked ? null : row.missing ? (
									<span data-caution={row.missing === 'error' || undefined}>{t(`admin.steam.wishlist.missingPrice.${row.missing}`)}</span>
								) : (
									<span>{where}</span>
								)}
								{row.steamPrice && <small>{t('admin.steam.wishlist.steamAt', { price: money(row.steamPrice) })}</small>}
								{row.keyPrice && <small>AllKeyShop: {money(row.keyPrice)}</small>}
								{row.staleSince && <small data-caution>{t('admin.steam.wishlist.priceFrom', { date: formatDay(row.staleSince, i18n.language) })}</small>}
							</td>
							<td role='cell' className='wl-col-action'>
								{row.unchecked ? (
									<span className='wl-verdict'>{t('admin.steam.wishlist.notChecked')}</span>
								) : (
									<span className='wl-verdict'>{t(`admin.steam.wishlist.${adviceLabelKey(row.action)}`)}</span>
								)}
								{row.variant && <small className='wl-variant'>{t('admin.steam.wishlist.states.with')}</small>}
								{row.provisional && <small>{t('admin.steam.wishlist.provisionalDeal')}</small>}
								{row.onlineAlternative && <small>{t('admin.steam.wishlist.onlineAlternative')}</small>}
							</td>
							<td role='cell' className='wl-col-actions'>
								{item.gdbGameId ? (
									<Link className='gdb-button' to={`/games/${item.gdbGameId}`} aria-label={t('admin.steam.wishlist.openInGdb', { name: item.name })}>
										{t('admin.steam.wishlist.open')}
									</Link>
								) : (
									<button
										type='button'
										className='gdb-button'
										aria-haspopup='dialog'
										aria-label={t('admin.steam.wishlist.addNamed', { name: item.name })}
										onClick={() => onAdd(item)}>
										{t('admin.steam.wishlist.add')}
									</button>
								)}
								<WishlistMenu label={t('admin.steam.wishlist.moreFor', { name: item.name })} entries={entries(item)} />
							</td>
						</tr>
					)
				})}
			</tbody>
		</table>
	)
}

export function WishlistPagination({ view }: { view: WishlistView }) {
	const { t } = useTranslation()
	const { filteredItems, firstRow, pageSize, setPageSize, pageCount, visiblePage, setPage } = view
	if (!filteredItems.length) return null
	return (
		<div className='wl-pagination'>
			<span role='status'>
				{t('admin.steam.wishlist.resultRange', { first: firstRow + 1, last: Math.min(firstRow + pageSize, filteredItems.length), total: filteredItems.length })}
			</span>
			<label>
				{t('admin.steam.wishlist.rowsPerPage')}
				<select
					value={pageSize}
					onChange={(event) => {
						const size = Number(event.target.value)
						setPageSize(size)
						setPage(Math.floor(firstRow / size))
					}}>
					{PAGE_SIZES.map((size) => (
						<option key={size} value={size}>
							{size}
						</option>
					))}
				</select>
			</label>
			{pageCount > 1 && (
				<>
					<button type='button' className='gdb-button' disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>
						{t('admin.steam.wishlist.previous')}
					</button>
					<select aria-label={t('admin.steam.wishlist.jumpPage')} value={visiblePage} onChange={(event) => setPage(Number(event.target.value))}>
						{Array.from({ length: pageCount }, (_, index) => (
							<option key={index} value={index}>
								{t('admin.steam.wishlist.page', { page: index + 1, total: pageCount })}
							</option>
						))}
					</select>
					<button type='button' className='gdb-button' disabled={visiblePage + 1 === pageCount} onClick={() => setPage(visiblePage + 1)}>
						{t('admin.steam.wishlist.next')}
					</button>
				</>
			)}
		</div>
	)
}
