import { useTranslation } from 'react-i18next'
import { suggestionKey, type useMatchSuggestions } from './useMatchSuggestions'

export const SteamSuggestionsTab = ({ view }: { view: ReturnType<typeof useMatchSuggestions> }) => {
	const { t } = useTranslation()
	const { source, suggestions, filtered, loading, dismissing, error, query, setQuery, selected, load, link, linkSelected, dismissSelected, toggle, toggleAll } = view
	const store = source === 'store'
	const texts = store ? 'admin.steam.storeSuggestions' : 'admin.steam.suggestionsView'
	const refresh = (
		<button className='btn btn-secondary btn-sm' onClick={() => void load()} disabled={loading}>
			{t('admin.steam.storeSuggestions.refresh')}
		</button>
	)

	if (loading) return <p>{t(store ? 'admin.steam.storeSuggestions.loading' : 'admin.steam.suggestionsView.searching')}</p>
	if (error) return <div className='alert alert--error'>{error}</div>
	if (suggestions.length === 0)
		return store ? (
			<div className='no-suggestions'>
				<p>{t('admin.steam.storeSuggestions.empty')}</p>
				{refresh}
			</div>
		) : (
			<p className='no-suggestions'>{t('admin.steam.suggestionsView.none')}</p>
		)

	return (
		<>
			<p className='suggestions-hint'>{t(`${texts}.hint`, { count: suggestions.length })}</p>
			<div className='suggestions-toolbar'>
				<input className='search-input' type='text' placeholder={t('admin.steam.common.searchByName')} value={query} onChange={(e) => setQuery(e.target.value)} />
				{store && refresh}
				{selected.size > 0 && (
					<div className='bulk-actions'>
						<span className='bulk-count'>{t('admin.steam.common.selectedCount', { count: selected.size })}</span>
						<button className='btn btn-primary btn-sm' onClick={() => void linkSelected()}>
							{t('admin.steam.common.linkSelected')}
						</button>
						<button className='btn btn-secondary btn-sm' onClick={() => void dismissSelected()} disabled={dismissing}>
							{t(dismissing ? 'admin.steam.common.dismissing' : 'admin.steam.common.dismissSelected')}
						</button>
					</div>
				)}
			</div>
			<div className='library-table-wrapper'>
				<table className='library-table'>
					<thead>
						<tr>
							<th className='check-cell'>
								<input
									type='checkbox'
									aria-label={t('admin.steam.common.selectVisibleSuggestions')}
									checked={filtered.length > 0 && filtered.every((s) => selected.has(suggestionKey(s)))}
									onChange={toggleAll}
								/>
							</th>
							<th>{t('admin.steam.common.steam')}</th>
							<th>{t('admin.steam.common.gdb')}</th>
							<th>{t('admin.steam.common.confidence')}</th>
							<th>{t('admin.steam.common.action')}</th>
						</tr>
					</thead>
					<tbody>
						{filtered.map((s) => {
							const key = suggestionKey(s)
							return (
								<tr key={key} className={selected.has(key) ? 'row--selected row--selectable' : 'row--selectable'} onClick={() => toggle(s)}>
									<td className='check-cell'>
										<input
											type='checkbox'
											aria-label={t('admin.steam.common.selectSuggestion', { steam: s.steamName, game: s.gdbGameName })}
											checked={selected.has(key)}
											onClick={(event) => event.stopPropagation()}
											onChange={() => toggle(s)}
										/>
									</td>
									<td>
										<div className='suggestion-game'>
											{s.steamIconUrl && <img src={s.steamIconUrl} alt='' width={32} height={32} style={{ borderRadius: 2 }} />}
											<div>
												<span className='game-name'>{s.steamName}</span>
												<span className='game-appid'>App {s.steamAppId}</span>
											</div>
										</div>
									</td>
									<td>
										<span className='game-name'>{s.gdbGameName}</span>
										<span className='game-appid'>GDB #{s.gdbGameId}</span>
									</td>
									<td>
										<span className={`confidence-badge confidence--${s.confidence === 100 ? 'high' : s.confidence >= 75 ? 'mid' : 'low'}`}>{s.confidence}%</span>
									</td>
									<td>
										<button
											className='btn btn-primary btn-sm'
											onClick={(event) => {
												event.stopPropagation()
												void link(s)
											}}>
											{t('admin.steam.common.link')}
										</button>
									</td>
								</tr>
							)
						})}
					</tbody>
				</table>
			</div>
		</>
	)
}
