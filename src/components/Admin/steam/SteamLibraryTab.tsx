import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { GameSearch } from './SteamGameSearch'
import { LIBRARY_PAGE_SIZE, type ImportAction, type LibrarySortKey, type useSteamLibraryImport } from './useSteamLibraryImport'

export const SteamLibraryTab = ({ view }: { view: ReturnType<typeof useSteamLibraryImport> }) => {
	const { t } = useTranslation()
	const { libraryLoading, importLoading, lastImportResult } = useAppSelector((state) => state.steam)
	const {
		linkTargets,
		filterUnmatched,
		setFilterUnmatched,
		linkLoading,
		linkResults,
		librarySearch,
		setLibrarySearch,
		librarySort,
		quickImportId,
		getAction,
		setAction,
		setLinkTarget,
		handleImport,
		handleSelectAllUnmatched,
		handleQuickImport,
		handleLibrarySort,
		filteredLibrary,
		libraryPageCount,
		clampedLibraryPage,
		setLibraryPage,
		pagedLibrary,
		handleSelectVisible,
		libraryBusy,
		totalActionCount,
		applyCounts,
	} = view

	const renderSortIndicator = (key: LibrarySortKey) => {
		if (librarySort.key !== key) return null
		return librarySort.direction === 'asc' ? ' ▲' : ' ▼'
	}

	return (
		<>
			{lastImportResult && (
				<div className='import-result alert alert--success'>
					<strong>{t('admin.steam.libraryView.importResult')}</strong> {t('admin.steam.libraryView.importCreated', { count: lastImportResult.created })},{' '}
					{t('admin.steam.libraryView.importLinked', { count: lastImportResult.linked })}, {t('admin.steam.libraryView.importSkipped', { count: lastImportResult.skipped })}
				</div>
			)}

			{linkResults && (
				<div className='import-result alert alert--success'>
					<strong>{t('admin.steam.libraryView.linkResult')}</strong> {t('admin.steam.libraryView.linkedCount', { count: linkResults.linked })}
					{linkResults.errors.length > 0 && (
						<ul>
							{linkResults.errors.map((e, i) => (
								<li key={i}>{e}</li>
							))}
						</ul>
					)}
				</div>
			)}

			<div className='import-controls'>
				<label className='filter-toggle'>
					<input type='checkbox' checked={filterUnmatched} onChange={(e) => setFilterUnmatched(e.target.checked)} />
					{t('admin.steam.libraryView.showOnlyUnmatched')}
				</label>
				<div className='import-actions'>
					<button type='button' className='btn btn-secondary' onClick={handleSelectVisible} disabled={libraryBusy || !pagedLibrary.some((game) => !game.gdbGameId)}>
						{t('admin.steam.libraryView.selectVisible')}
					</button>
					<button className='btn btn-secondary' onClick={handleSelectAllUnmatched} disabled={libraryBusy}>
						{t('admin.steam.libraryView.selectAllUnmatched')}
					</button>
					<button className='btn btn-primary' onClick={handleImport} disabled={libraryBusy || totalActionCount === 0}>
						{importLoading || linkLoading
							? t('admin.steam.libraryView.processing')
							: [t('admin.steam.libraryView.apply'), applyCounts && `(${applyCounts})`].filter(Boolean).join(' ')}
					</button>
				</div>
			</div>
			<input
				className='search-input search-input--library'
				type='text'
				placeholder={t('admin.steam.libraryView.searchPlaceholder')}
				value={librarySearch}
				onChange={(e) => setLibrarySearch(e.target.value)}
			/>

			{libraryLoading ? (
				<p>{t('admin.steam.libraryView.loading')}</p>
			) : (
				<>
					<div className='library-table-wrapper'>
						<table className='library-table'>
							<thead>
								<tr>
									<th>{t('admin.steam.libraryView.colCover')}</th>
									<th>
										<button type='button' className='library-sort' onClick={() => handleLibrarySort('name')}>
											{t('admin.steam.libraryView.colName')}
											{renderSortIndicator('name')}
										</button>
									</th>
									<th>
										<button type='button' className='library-sort' onClick={() => handleLibrarySort('playtime')}>
											{t('admin.steam.libraryView.colPlaytime')}
											{renderSortIndicator('playtime')}
										</button>
									</th>
									<th>
										<button type='button' className='library-sort' onClick={() => handleLibrarySort('status')}>
											{t('admin.steam.libraryView.colStatus')}
											{renderSortIndicator('status')}
										</button>
									</th>
									<th>
										<button type='button' className='library-sort' onClick={() => handleLibrarySort('action')}>
											{t('admin.steam.libraryView.colAction')}
											{renderSortIndicator('action')}
										</button>
									</th>
								</tr>
							</thead>
							<tbody>
								{pagedLibrary.map((game) => {
									const action = getAction(game.appId)
									return (
										<tr key={game.appId} className={action === 'create' ? 'row--selected' : action === 'link' ? 'row--link' : ''}>
											<td>
												{game.gdbGameId ? (
													game.iconUrl ? (
														<img src={game.iconUrl} alt='' width={32} height={32} style={{ borderRadius: 2 }} />
													) : (
														<div className='no-icon' />
													)
												) : (
													<button
														type='button'
														className='steam-library-quick-create'
														aria-label={t('admin.steam.libraryView.quickCreate', { game: game.name })}
														disabled={libraryBusy}
														onClick={() => {
															void handleQuickImport(game.appId)
														}}>
														{game.iconUrl ? <img src={game.iconUrl} alt='' width={32} height={32} style={{ borderRadius: 2 }} /> : <span aria-hidden='true'>＋</span>}
													</button>
												)}
											</td>
											<td>
												{game.gdbGameId ? (
													<span className='game-name'>{game.name}</span>
												) : (
													<button
														type='button'
														className='game-name steam-library-quick-create'
														disabled={libraryBusy}
														title={t('admin.steam.libraryView.quickCreate', { game: game.name })}
														onClick={() => {
															void handleQuickImport(game.appId)
														}}>
														{quickImportId === game.appId ? t('admin.steam.libraryView.processing') : game.name}
													</button>
												)}
												<span className='game-appid'>App {game.appId}</span>
											</td>
											<td>{game.playtimeForever > 0 ? `${Math.round(game.playtimeForever / 60)}h` : '—'}</td>
											<td>
												{game.gdbGameId ? (
													<span className='badge badge--exists'>{t('admin.steam.libraryView.inGdb', { id: game.gdbGameId })}</span>
												) : (
													<span className='badge badge--missing'>{t('admin.steam.libraryView.notImported')}</span>
												)}
											</td>
											<td className='action-cell'>
												<select
													aria-label={t('admin.steam.common.actionFor', { game: game.name })}
													value={action}
													disabled={libraryBusy}
													onChange={(e) => setAction(game.appId, e.target.value as ImportAction)}
													className='action-select'>
													<option value='skip'>{t('admin.steam.libraryView.actionSkip')}</option>
													<option value='create'>{t('admin.steam.libraryView.actionCreate')}</option>
													<option value='link'>{t('admin.steam.libraryView.actionLink')}</option>
												</select>
												{action === 'link' && (
													<GameSearch onSelect={(g) => setLinkTarget(game.appId, { gameId: g.id, gameName: g.name })} selected={linkTargets.get(game.appId) ?? null} />
												)}
											</td>
										</tr>
									)
								})}
							</tbody>
						</table>
					</div>
					{pagedLibrary.length === 0 && <p className='library-empty'>{t('admin.steam.libraryView.empty')}</p>}
					{filteredLibrary.length > LIBRARY_PAGE_SIZE && (
						<div className='library-pagination'>
							<button className='btn btn-secondary btn-sm' onClick={() => setLibraryPage((p) => Math.max(1, p - 1))} disabled={clampedLibraryPage <= 1}>
								{t('common.previous')}
							</button>
							<span className='library-pagination__info'>
								{t('admin.steam.libraryView.pageInfo', { page: clampedLibraryPage, pages: libraryPageCount })} ·{' '}
								{t('admin.steam.libraryView.rowsInfo', { count: filteredLibrary.length })}
							</span>
							<button
								className='btn btn-secondary btn-sm'
								onClick={() => setLibraryPage((p) => Math.min(libraryPageCount, p + 1))}
								disabled={clampedLibraryPage >= libraryPageCount}>
								{t('common.next')}
							</button>
						</div>
					)}
				</>
			)}
		</>
	)
}
