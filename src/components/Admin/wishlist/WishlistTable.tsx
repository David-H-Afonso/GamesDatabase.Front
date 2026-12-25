import { useTranslation } from 'react-i18next'
import { formatPrice, adviceLabelKey, providerLabelKey } from './wishlistFormat'
import type { useAddToGdb } from './useAddToGdb'
import type { WishlistData } from './useWishlistData'
import { PAGE_SIZES, type WishlistView } from './useWishlistView'
import { WishlistSource } from './WishlistSource'

interface Props {
	data: WishlistData
	view: WishlistView
	adding: ReturnType<typeof useAddToGdb>
}

export function WishlistTable({ data, view, adding: gdb }: Props) {
	const { t } = useTranslation()
	const { prices, analysis, country, active, startingAnalysis, startAnalysis, setError, refresh } = data
	const { sort, descending, changeSort, visibleItems, filteredItems, selected, selectItems, adviceFor, firstRow, pageSize, setPageSize, pageCount, visiblePage, setPage } = view
	const { addItem, setAddItem, statuses, statusId, setStatusId, adding, prepareAdd, saveToGdb } = gdb
	const unchecked = <span className='steam-wishlist-unchecked'>{t('admin.steam.wishlist.notChecked')}</span>
	return (
		<>
			{visibleItems.length > 0 ? (
				<div className='steam-wishlist-table-wrap'>
					<table className='steam-wishlist-table' role='table'>
						<thead role='rowgroup'>
							<tr role='row'>
								<th scope='col' aria-label={t('admin.steam.wishlist.selectPage')} />
								{(
									[
										['name', t('admin.steam.wishlist.game')],
										['price', 'Steam'],
										['akp', 'AllKeyShop'],
										['archivedcatalog', 'ArchivedCatalog'],
										['action', t('admin.steam.wishlist.recommendation')],
									] as const
								).map(([column, heading]) => (
									<th key={column} scope='col' role='columnheader' aria-sort={sort === column ? (descending ? 'descending' : 'ascending') : undefined}>
										<button type='button' onClick={() => changeSort(column)}>
											{heading}
											<span aria-hidden='true'>{sort === column ? (descending ? ' ↓' : ' ↑') : ' ↕'}</span>
										</button>
									</th>
								))}
								<th scope='col'>{t('admin.steam.wishlist.actions')}</th>
							</tr>
						</thead>
						<tbody role='rowgroup'>
							{visibleItems.map((item) => {
								const price = prices[item.appId]
								const sources = analysis[item.appId]?.sources
								const advice = adviceFor(item.appId)
								const displayPrice =
									price?.status === 'ok'
										? price.isFree
											? t('admin.steam.wishlist.free')
											: price.finalMinor != null && price.currency
												? formatPrice(price.finalMinor, price.currency)
												: t('admin.steam.wishlist.unavailable')
										: t(`admin.steam.wishlist.${providerLabelKey(price?.status ?? 'unchecked')}`, { defaultValue: t('admin.steam.wishlist.unknown') })
								return (
									<tr key={item.appId} role='row' data-selected={selected.has(item.appId)}>
										<td role='cell' className='steam-wishlist-select'>
											<label>
												<input
													type='checkbox'
													checked={selected.has(item.appId)}
													aria-label={t('admin.steam.wishlist.selectGame', { name: item.name })}
													onChange={(event) => selectItems([item.appId], event.target.checked)}
												/>
											</label>
										</td>
										<td role='cell' className='steam-wishlist-game'>
											<strong>{item.name}</strong>
											<small className='steam-wishlist-source-meta'>
												#{item.position + 1} · AppID {item.appId}
												{item.gdbGameId && ` · ${t('admin.steam.wishlist.inGdb', { id: item.gdbGameId })}`}
											</small>
										</td>
										<td role='cell' className='steam-wishlist-steam-price' data-label='Steam'>
											{!price ? (
												unchecked
											) : price.sourceUrl && price.status === 'ok' ? (
												<a href={price.sourceUrl} target='_blank' rel='noreferrer' title={new Date(price.checkedAt).toLocaleString()}>
													<strong>{displayPrice}</strong>
												</a>
											) : (
												<span className='steam-wishlist-pill' data-status={price.status}>
													{displayPrice}
												</span>
											)}
											{price?.status === 'ok' && !!price.discountPercent && <small className='steam-wishlist-discount'>−{price.discountPercent}%</small>}
											{price?.currency && (
												<small
													className='steam-wishlist-source-meta'
													title={
														price.observedSince
															? t('admin.steam.wishlist.observedSince', {
																	date: new Date(price.observedSince).toLocaleDateString(),
																})
															: undefined
													}>
													{price.observedLowMinor != null
														? t('admin.steam.wishlist.observedLow', {
																price: formatPrice(price.observedLowMinor, price.currency),
															})
														: t('admin.steam.wishlist.noObservedLow')}
												</small>
											)}
										</td>
										<td role='cell' data-label='AllKeyShop'>
											<WishlistSource item={item} provider='akp' observation={sources?.akp} country={country} setError={setError} refresh={refresh} />
										</td>
										<td role='cell' data-label='ArchivedCatalog'>
											<WishlistSource
												item={item}
												provider='archivedcatalog'
												observation={analysis[item.appId]?.isDlc ? { status: 'skipped', reason: 'dlc' } : sources?.archivedcatalog}
												country={country}
												setError={setError}
												refresh={refresh}
											/>
										</td>
										<td role='cell' className='steam-wishlist-decision' data-label={t('admin.steam.wishlist.recommendation')}>
											<strong className='steam-wishlist-pill' data-action={advice.action}>
												{t(`admin.steam.wishlist.${adviceLabelKey(advice.action)}`)}
											</strong>
											{['steamOpportunity', 'superDeal'].includes(advice.action) && (
												<small className='steam-wishlist-source-meta'>{t(`admin.steam.wishlist.${advice.provisional ? 'provisionalDeal' : 'opportunityNote'}`)}</small>
											)}
											{advice.alternative && <small className='steam-wishlist-source-meta'>{t('admin.steam.wishlist.onlineAlternative')}</small>}
										</td>
										<td role='cell' className='steam-wishlist-game-actions'>
											<button className='steam-wishlist-add-link' disabled={active || startingAnalysis} onClick={() => void startAnalysis(item.appId)}>
												{t('admin.steam.wishlist.analyzeOne')}
											</button>
											{!item.gdbGameId && (
												<div className='steam-wishlist-import-actions'>
													{addItem?.appId === item.appId ? (
														<>
															<label className='steam-wishlist-field'>
																{t('admin.steam.wishlist.addStatus')}
																<select value={statusId} disabled={adding} onChange={(event) => setStatusId(Number(event.target.value))}>
																	<option value={0}>{t('admin.steam.wishlist.chooseStatus')}</option>
																	{statuses.map((status) => (
																		<option key={status.id} value={status.id}>
																			{status.name}
																		</option>
																	))}
																</select>
															</label>
															<button className='btn btn-primary btn-sm' disabled={!statusId || adding} onClick={() => void saveToGdb()}>
																{t('admin.steam.wishlist.confirmAdd')}
															</button>
															<button className='btn btn-secondary btn-sm' disabled={adding} onClick={() => setAddItem(undefined)}>
																{t('common.close')}
															</button>
														</>
													) : (
														<button className='steam-wishlist-add-link' disabled={adding} onClick={() => void prepareAdd(item)}>
															{t('admin.steam.wishlist.addToGdb')}
														</button>
													)}
												</div>
											)}
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</div>
			) : (
				<div className='steam-wishlist-empty' role='status'>
					{t('admin.steam.wishlist.noMatches')}
				</div>
			)}
			<div className='steam-wishlist-pagination'>
				{filteredItems.length > 0 && (
					<span role='status'>
						{t('admin.steam.wishlist.resultRange', { first: firstRow + 1, last: Math.min(firstRow + pageSize, filteredItems.length), total: filteredItems.length })}
					</span>
				)}
				<label className='steam-wishlist-field'>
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
						<button className='btn btn-secondary btn-sm' disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>
							{t('admin.steam.wishlist.previous')}
						</button>
						<label className='steam-wishlist-field'>
							{t('admin.steam.wishlist.jumpPage')}
							<select value={visiblePage} onChange={(event) => setPage(Number(event.target.value))}>
								{Array.from({ length: pageCount }, (_, index) => (
									<option key={index} value={index}>
										{t('admin.steam.wishlist.page', { page: index + 1, total: pageCount })}
									</option>
								))}
							</select>
						</label>
						<button className='btn btn-secondary btn-sm' disabled={visiblePage + 1 === pageCount} onClick={() => setPage(visiblePage + 1)}>
							{t('admin.steam.wishlist.next')}
						</button>
					</>
				)}
			</div>
		</>
	)
}
