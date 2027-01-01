import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { SteamWishlistItem, SteamWishlistSource } from '@/services/SteamService/SteamService'
import { providerState, type WishlistSort } from '../wishlistSorting'
import { rowSummary, type RowSummary } from './rowSummary'
import { moduleLinks, moduleObservation, sourceLinks } from './sourceLinks'
import type { WishlistData } from './useWishlistData'
import { PAGE_SIZES, type WishlistView } from './useWishlistView'
import { WishlistArt } from './WishlistArt'
import { adviceLabel, formatDay, formatPrice, PHONE, providerLabelKey, shortSize } from './wishlistFormat'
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
	const { prices, analysis, active, startingAnalysis, startAnalysis, sources, linkSchemes } = data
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
				{['noExactMatch', 'manualMissing'].includes(value) ? t('admin.steam.wishlist.noMatch') : state(value)}
			</span>
		)
	const verdictText = (action: string, availableOn?: string) => {
		const value = adviceLabel(action, availableOn, sources)
		return 'name' in value ? t(value.key, { name: value.name }) : t(value.key)
	}
	const badgeLabel = (source: SteamWishlistSource, badgeId?: string) => {
		const badge = source.badges.find((entry) => entry.id === badgeId)
		return badge ? (i18n.language.toLowerCase().startsWith('es') ? badge.labelEs : badge.labelEn) : undefined
	}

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
		const meta = analysis[item.appId]
		const akp = sourceLinks(item.name, 'akp', meta?.sources?.akp)
		const akpHref = akp.pageUrl ?? akp.searchUrl
		const keyPage = meta?.keyPrices?.sourceUrl
		const moduleEntries: { label: string; href: string; hint?: string }[] = sources.flatMap((source) => {
			const observation = moduleObservation(meta, source)
			const pageUrl = sourceLinks(item.name, source.id, observation).pageUrl
			const links = moduleLinks(observation?.links, i18n.language, linkSchemes)
			return [
				...(pageUrl ? [{ label: t('admin.steam.wishlist.openPage', { provider: source.name }), href: pageUrl }] : []),
				...links.map((link) => ({
					label: link.label,
					href: link.href,
					...(link.opensApp ? { hint: t('admin.steam.wishlist.opensApp', { scheme: link.scheme }) } : {}),
				})),
			]
		})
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
					...(akpHref
						? [{ label: t(akp.pageUrl ? 'admin.steam.wishlist.openPage' : 'admin.steam.wishlist.searchOn', { provider: 'AllKeyShop' }), href: akpHref }]
						: []),
					...moduleEntries,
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

	/** Show the result and the first allowed action; the detail and row menu retain all links. */
	const moduleCell = (item: SteamWishlistItem, source: SteamWishlistSource) => {
		const observation = moduleObservation(analysis[item.appId], source)
		const value = providerState(observation)
		if (observation?.status !== 'ok') return <span className='wl-quiet'>{nothing(value)}</span>
		const { pageUrl } = sourceLinks(item.name, source.id, observation)
		const badge = source.badges.find((entry) => entry.id === observation.badgeId)
		const label = badgeLabel(source, observation.badgeId) ?? state(value)
		const size = shortSize(observation.size, i18n.language)
		const shown = size ?? label
		const [link] = moduleLinks(observation.links, i18n.language, linkSchemes)
		const linkLabel = link && `${link.label}: ${item.name}`
		const notice = link?.opensApp ? t('admin.steam.wishlist.opensApp', { scheme: link.scheme }) : undefined
		return (
			<div className='wl-module'>
				<div className='wl-module__actions'>
					{pageUrl ? (
						<a href={pageUrl} target='_blank' rel='noreferrer' aria-label={`${source.name} ${shown}: ${item.name}`}>
							{size ?? t('admin.steam.wishlist.viewPage')}
						</a>
					) : (
						<span>{shown}</span>
					)}
					{link && (
						<a
							className='gdb-icon-button wl-module__link'
							href={link.href}
							aria-label={notice ? `${linkLabel}. ${notice}` : linkLabel}
							title={notice ? `${link.label} · ${notice}` : link.label}
							{...(link.external ? { target: '_blank', rel: 'noreferrer' } : {})}>
							<CollectionIcon name={link.opensApp ? 'download' : 'external'} />
						</a>
					)}
				</div>
				{badge && (size || pageUrl) && (
					<span className='wl-badge' data-tone={badge.tone}>
						{label}
					</span>
				)}
			</div>
		)
	}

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
										<span className='wl-verdict'>{row.unchecked ? t('admin.steam.wishlist.notChecked') : verdictText(row.action, row.availableOn)}</span>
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
										{sources.map((source) => (
											<div key={source.id}>
												<dt>{source.name}</dt>
												<dd>{moduleCell(item, source)}</dd>
											</div>
										))}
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
						{heading('discount', t('admin.steam.wishlist.discount'))}
						{heading('price', 'Steam')}
						{heading('akp', t('admin.steam.wishlist.keys'))}
						<th scope='col'>{t('admin.steam.wishlist.shop')}</th>
						{sources.map((source) => heading(`size:${source.id}`, source.name, 'wl-col-module'))}
						{heading('low', t('admin.steam.wishlist.low'))}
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
								<td className='wl-discount'>{row.discount > 0 && `−${row.discount} %`}</td>
								<td data-best={row.best === 'steam' || undefined}>
									{steamCell(item, row)}
								</td>
								<td data-best={row.best === 'key' || undefined}>
									{keyCell(row)}
								</td>
								<td className='wl-quiet wl-col-shop' title={row.merchant}>
									{row.merchant}
								</td>
								{sources.map((source) => (
									<td key={source.id} className='wl-col-module'>
										{moduleCell(item, source)}
									</td>
								))}
								<td className='wl-quiet'>{row.observedLow && money(row.observedLow)}</td>
								<td className='wl-col-advice'>
									<span className='wl-verdict'>{row.unchecked ? t('admin.steam.wishlist.notChecked') : verdictText(row.action, row.availableOn)}</span>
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
