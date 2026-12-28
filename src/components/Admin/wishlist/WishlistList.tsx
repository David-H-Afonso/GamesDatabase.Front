import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import type { WishlistSort } from '../wishlistSorting'
import { rowSummary, type RowSummary } from './rowSummary'
import { sourceLinks } from './sourceLinks'
import type { WishlistData } from './useWishlistData'
import { PAGE_SIZES, type WishlistView } from './useWishlistView'
import { WishlistArt } from './WishlistArt'
import { adviceLabelKey, formatDay, formatPrice, PHONE, providerLabelKey, shortSize } from './wishlistFormat'
import { WishlistMenu, type MenuEntry } from './WishlistMenu'

interface Props {
	data: WishlistData
	view: WishlistView
	selecting: boolean
	onDetail: (item: SteamWishlistItem) => void
	onAdd: (item: SteamWishlistItem) => void
	onOpen: (item: SteamWishlistItem) => void
	onMark: (item: SteamWishlistItem) => void
	onOwned: (item: SteamWishlistItem, owned: boolean) => void
}

export function WishlistList({ data, view, selecting, onDetail, onAdd, onOpen, onMark, onOwned }: Props) {
	const { t, i18n } = useTranslation()
	const { prices, analysis, active, startingAnalysis, startAnalysis } = data
	const { sort, highFirst, changeSort, visibleItems, selected, selectItems, allVisibleSelected, setPageCheckbox } = view
	const phone = useMediaQuery(PHONE)
	const list = useRef<HTMLDivElement>(null)
	const shownPage = useRef(view.visiblePage)
	// Another page starts at its first game.
	useEffect(() => {
		if (shownPage.current === view.visiblePage) return
		shownPage.current = view.visiblePage
		if (phone) list.current?.scrollIntoView?.({ block: 'start' })
		else if (list.current) list.current.scrollTop = 0
	}, [phone, view.visiblePage])
	const money = (value: { minor: number; currency: string }) => formatPrice(value.minor, value.currency, i18n.language)
	const state = (value: string) =>
		t(`admin.steam.wishlist.${value === 'official' ? 'officialOnly' : providerLabelKey(value)}`, { defaultValue: t('admin.steam.wishlist.states.unknown') })
	/** Nothing to show: a dash when it was never looked up, otherwise the reason. */
	const nothing = (value: string) =>
		value === 'unchecked' ? (
			<>
				<span aria-hidden='true'>–</span>
				<span className='sr-only'>{t('admin.steam.wishlist.notChecked')}</span>
			</>
		) : (
			<span className='wl-reason' title={state(value)}>
				{['noExactMatch', 'catalogNoCandidate', 'manualMissing'].includes(value) ? t('admin.steam.wishlist.noMatch') : state(value)}
			</span>
		)

	/** The last price read, when the latest check failed. */
	const last = (price: { minor: number; currency: string; date: string }, reason: string) => (
		<span className='wl-last' title={reason}>
			<span className='wl-price'>{money(price)}</span>
			<small>{t('admin.steam.wishlist.lastPriceFrom', { date: formatDay(price.date, i18n.language) })}</small>
		</span>
	)

	const heading = (column: WishlistSort, label: string, className = '') => (
		<th scope='col' className={className} aria-sort={sort === column ? (highFirst ? 'descending' : 'ascending') : undefined}>
			<button type='button' onClick={() => changeSort(column)}>
				{label}
				<CollectionIcon name={sort === column && !highFirst ? 'up' : 'down'} />
			</button>
		</th>
	)

	const entries = (item: SteamWishlistItem): MenuEntry[] => {
		const sources = analysis[item.appId]?.sources
		const akp = sourceLinks(item.name, 'akp', sources?.akp)
		const archivedcatalog = sourceLinks(item.name, 'archivedcatalog', sources?.archivedcatalog)
		const keyPage = analysis[item.appId]?.keyPrices?.sourceUrl
		const isDlc = analysis[item.appId]?.isDlc
		return [
			item.gdbGameId
				? { label: t('admin.steam.wishlist.openInGdbShort'), onSelect: () => onOpen(item) }
				: { label: t('admin.steam.wishlist.addToGdb'), onSelect: () => onAdd(item) },
			{ label: t('admin.steam.wishlist.details'), onSelect: () => onDetail(item) },
			{ label: t('admin.steam.wishlist.markAs'), onSelect: () => onMark(item) },
			{ label: t(`admin.steam.wishlist.${item.ownedAt ? 'notOwned' : 'markOwned'}`), onSelect: () => onOwned(item, !item.ownedAt) },
			{ label: t('admin.steam.wishlist.analyzeOne'), onSelect: () => void startAnalysis(item.appId), disabled: active || startingAnalysis },
			{
				label: t('admin.steam.wishlist.stores'),
				entries: [
					{ label: t('admin.steam.wishlist.openPage', { provider: 'Steam' }), href: prices[item.appId]?.sourceUrl ?? `https://store.steampowered.com/app/${item.appId}/` },
					...(keyPage ? [{ label: t('admin.steam.wishlist.openPage', { provider: 'GG.deals' }), href: keyPage }] : []),
					{ label: t(akp.pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: 'AllKeyShop' }), href: akp.pageUrl ?? akp.searchUrl },
					...(isDlc
						? []
						: [
								{
									label: t(archivedcatalog.pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: 'ArchivedCatalog' }),
									href: archivedcatalog.pageUrl ?? archivedcatalog.searchUrl,
								},
								...archivedcatalog.archivelinks.map((href, index) => ({ label: `${t('admin.steam.wishlist.downloadArchive')}${archivedcatalog.archivelinks.length > 1 ? ` ${index + 1}` : ''}`, href })),
							]),
				],
			},
		]
	}

	const steamCell = (item: SteamWishlistItem, row: RowSummary) =>
		row.free ? (
			<strong>{t('admin.steam.wishlist.free')}</strong>
		) : row.steam ? (
			<a className='wl-price' href={prices[item.appId]?.sourceUrl ?? `https://store.steampowered.com/app/${item.appId}/`} target='_blank' rel='noreferrer'>
				{money(row.steam)}
			</a>
		) : row.lastSteam ? (
			last(row.lastSteam, t(`admin.steam.wishlist.missingPrice.${row.missing ?? 'unknown'}`))
		) : row.missing ? (
			<span className='wl-reason' title={t(`admin.steam.wishlist.missingPrice.${row.missing}`)} data-caution={row.missing === 'error' || undefined}>
				{t(`admin.steam.wishlist.noPrice.${row.missing}`)}
			</span>
		) : (
			nothing('unchecked')
		)

	const keyCell = (row: RowSummary) =>
		row.key ? (
			row.keyUrl ? (
				<a className='wl-price' href={row.keyUrl} target='_blank' rel='noreferrer'>
					{money(row.key)}
				</a>
			) : (
				<span className='wl-price'>{money(row.key)}</span>
			)
		) : row.lastKey ? (
			last(row.lastKey, state(row.keyState))
		) : (
			nothing(row.keyState)
		)

	const archiveCell = (item: SteamWishlistItem, row: RowSummary) =>
		row.archive ? (
			<div className='wl-archive'>
				{row.archive.pageUrl ? (
					<a href={row.archive.pageUrl} target='_blank' rel='noreferrer' aria-label={`ArchivedCatalog ${row.archive.size ?? ''}: ${item.name}`}>
						{shortSize(row.archive.size, i18n.language) ?? t('admin.steam.wishlist.archivePage')}
					</a>
				) : (
					<span>{shortSize(row.archive.size, i18n.language) ?? state(row.archiveState)}</span>
				)}
				{row.archive.archivelinks[0] ? (
					<a className='gdb-icon-button wl-archivelink' href={row.archive.archivelinks[0]} aria-label={`${t('admin.steam.wishlist.downloadArchive')}: ${item.name}`}>
						<CollectionIcon name='archivelink' />
					</a>
				) : (
					<span aria-hidden='true' />
				)}
				{row.variant ? (
					<span className='wl-method wl-variant'>{t('admin.steam.wishlist.states.with')}</span>
				) : row.archiveState === 'methodUnknown' ? (
					<span className='wl-method' data-caution>
						{t('admin.steam.wishlist.methodToReview')}
					</span>
				) : null}
			</div>
		) : (
			<span className='wl-quiet'>{nothing(row.archiveState)}</span>
		)

	const noteOf = (row: RowSummary) =>
		row.manual
			? t('admin.steam.wishlist.markedByYou')
			: row.provisional
				? t('admin.steam.wishlist.provisionalDeal')
				: row.onlineAlternative
					? t('admin.steam.wishlist.onlineAlternative')
					: row.staleSince
						? t('admin.steam.wishlist.priceFrom', { date: formatDay(row.staleSince, i18n.language) })
						: undefined

	const check = (item: SteamWishlistItem) =>
		selecting && (
			<label className='wl-check'>
				<input
					type='checkbox'
					checked={selected.has(item.appId)}
					aria-label={t('admin.steam.wishlist.selectGame', { name: item.name })}
					onChange={(event) => selectItems([item.appId], event.target.checked)}
				/>
			</label>
		)

	if (phone)
		return (
			<div className='wl-cards' ref={list}>
				{selecting && (
					<label className='wl-cards__all'>
						<input
							ref={setPageCheckbox}
							type='checkbox'
							checked={allVisibleSelected}
							onChange={(event) =>
								selectItems(
									visibleItems.map((item) => item.appId),
									event.target.checked
								)
							}
						/>
						{t('admin.steam.wishlist.selectPage')}
					</label>
				)}
				<ul aria-label={t('admin.steam.wishlist.resultsTitle')}>
					{visibleItems.map((item) => {
						const row = rowSummary(prices[item.appId], analysis[item.appId])
						const note = noteOf(row)
						return (
							<li key={item.appId} className='wl-card' data-tone={row.tone} data-selected={selected.has(item.appId) || undefined}>
								<div className='wl-card__head'>
									{check(item)}
									<WishlistArt item={item} />
									<div>
										<button type='button' className='wl-name' aria-haspopup='dialog' onClick={() => onDetail(item)}>
											{item.name}
										</button>
										<span className='wl-verdict'>{t(`admin.steam.wishlist.${row.unchecked ? 'notChecked' : adviceLabelKey(row.action)}`)}</span>
										{note && <small>{note}</small>}
									</div>
									<WishlistMenu label={t('admin.steam.wishlist.moreFor', { name: item.name })} title={item.name} entries={entries(item)} />
								</div>
								{!row.unchecked && (
									<dl className='wl-card__prices'>
										<div data-best={row.best === 'steam' || undefined}>
											<dt>Steam {row.discount > 0 && <span className='wl-discount'>{`−${row.discount} %`}</span>}</dt>
											<dd>{steamCell(item, row)}</dd>
										</div>
										<div data-best={row.best === 'key' || undefined}>
											<dt>{t('admin.steam.wishlist.keys')}</dt>
											<dd>{keyCell(row)}</dd>
										</div>
										<div>
											<dt>ArchivedCatalog</dt>
											<dd>{archiveCell(item, row)}</dd>
										</div>
									</dl>
								)}
							</li>
						)
					})}
				</ul>
			</div>
		)

	return (
		<div ref={list} className='wl-scroll' role='region' tabIndex={0} aria-label={t('admin.steam.wishlist.resultsTitle')}>
			<table className='wl-table'>
				<thead>
					<tr>
						<th scope='col' className='wl-col-game' aria-sort={sort === 'name' ? (highFirst ? 'descending' : 'ascending') : undefined}>
							<div>
								{selecting && (
									<label className='wl-check'>
										<input
											ref={setPageCheckbox}
											type='checkbox'
											aria-label={t('admin.steam.wishlist.selectPage')}
											checked={allVisibleSelected}
											onChange={(event) =>
												selectItems(
													visibleItems.map((item) => item.appId),
													event.target.checked
												)
											}
										/>
									</label>
								)}
								<button type='button' onClick={() => changeSort('name')}>
									{t('admin.steam.wishlist.game')}
									<CollectionIcon name={sort === 'name' && !highFirst ? 'up' : 'down'} />
								</button>
							</div>
						</th>
						{heading('discount', t('admin.steam.wishlist.discount'), 'wl-num')}
						{heading('price', 'Steam', 'wl-num')}
						{heading('akp', t('admin.steam.wishlist.keys'), 'wl-num')}
						<th scope='col'>{t('admin.steam.wishlist.shop')}</th>
						{heading('size', 'ArchivedCatalog', 'wl-col-archive')}
						{heading('low', t('admin.steam.wishlist.low'), 'wl-num')}
						{heading('score', t('admin.steam.wishlist.recommendation'))}
						<th scope='col'>
							<span className='sr-only'>{t('admin.steam.wishlist.actions')}</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{visibleItems.map((item) => {
						const row = rowSummary(prices[item.appId], analysis[item.appId])
						const note = noteOf(row)
						return (
							<tr key={item.appId} data-tone={row.tone} data-selected={selected.has(item.appId) || undefined}>
								<td className='wl-col-game'>
									<div>
										{check(item)}
										<WishlistArt item={item} />
										<button type='button' className='wl-name' title={item.name} aria-haspopup='dialog' onClick={() => onDetail(item)}>
											{item.name}
										</button>
									</div>
								</td>
								<td className='wl-num wl-discount'>{row.discount > 0 && `−${row.discount} %`}</td>
								<td className='wl-num' data-best={row.best === 'steam' || undefined}>
									{steamCell(item, row)}
								</td>
								<td className='wl-num' data-best={row.best === 'key' || undefined}>
									{keyCell(row)}
								</td>
								<td className='wl-quiet wl-col-shop' title={row.merchant}>
									{row.merchant}
								</td>
								<td className='wl-col-archive'>{archiveCell(item, row)}</td>
								<td className='wl-num wl-quiet'>{row.observedLow && money(row.observedLow)}</td>
								<td className='wl-col-advice'>
									<span className='wl-verdict'>{t(`admin.steam.wishlist.${row.unchecked ? 'notChecked' : adviceLabelKey(row.action)}`)}</span>
									{note && <small>{note}</small>}
								</td>
								<td className='wl-col-actions'>
									{item.gdbGameId ? (
										<button
											type='button'
											className='gdb-button'
											aria-haspopup='dialog'
											aria-label={t('admin.steam.wishlist.openInGdb', { name: item.name })}
											onClick={() => onOpen(item)}>
											{t('admin.steam.wishlist.open')}
										</button>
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
		</div>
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
