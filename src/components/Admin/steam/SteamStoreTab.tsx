import { useTranslation } from 'react-i18next'
import type { useStoreSearch } from './useStoreSearch'

export const SteamStoreTab = ({ search, libraryAppIds }: { search: ReturnType<typeof useStoreSearch>; libraryAppIds: Set<number> }) => {
	const { t } = useTranslation()
	const { storeQuery, storeResults, storeLoading, storeSearched, storeAdding, storeAdded, handleStoreQueryChange, handleAddStoreGame } = search

	return (
		<div className='store-search-view'>
			<p className='store-search-hint'>{t('admin.steam.store.hint')}</p>
			<input className='search-input' type='text' placeholder={t('admin.steam.store.placeholder')} value={storeQuery} onChange={handleStoreQueryChange} autoFocus />
			{storeLoading && <p className='store-loading'>{t('admin.steam.store.searching')}</p>}
			{!storeLoading && storeSearched && storeResults.length === 0 && <p className='store-no-results'>{t('admin.steam.store.noResults', { query: storeQuery })}</p>}
			{storeResults.length > 0 && (
				<div className='store-results-grid'>
					{storeResults.map((game) => {
						const addedState = storeAdded.get(game.appId)
						const isAdding = storeAdding.has(game.appId)
						const alreadyInLibrary = libraryAppIds.has(game.appId)
						const inGdb = addedState === 'created' || alreadyInLibrary || addedState === 'exists'
						return (
							<div key={game.appId} className={`store-card${inGdb ? ' store-card--added' : ''}`}>
								<div className='store-card-cover'>{(game.heroUrl || game.coverUrl) && <img src={game.heroUrl ?? game.coverUrl} alt={game.name} loading='lazy' />}</div>
								<div className='store-card-info'>
									<span className='store-card-name'>{game.name}</span>
									<span className='store-card-appid'>App {game.appId}</span>
									<div className='store-card-meta'>
										{game.metascore != null && <span className='store-card-score'>{game.metascore}</span>}
										{game.price ? (
											<span className='store-card-price'>
												{game.discountPercent ? (
													<>
														<span className='price-original'>{game.originalPrice}</span>
														<span className='price-discount'>-{game.discountPercent}%</span>
														<span className='price-final'>{game.price}</span>
													</>
												) : (
													game.price
												)}
											</span>
										) : (
											<span className='store-card-price store-card-price--free'>{t('admin.steam.store.free')}</span>
										)}
									</div>
								</div>
								<div className='store-card-action'>
									{inGdb ? (
										<span className='badge badge--exists'>{t('admin.steam.store.inGdb')}</span>
									) : addedState === 'error' ? (
										<button className='btn btn-secondary btn-sm' onClick={() => handleAddStoreGame(game.appId)}>
											{t('admin.steam.store.retry')}
										</button>
									) : (
										<button className='btn btn-primary btn-sm' onClick={() => handleAddStoreGame(game.appId)} disabled={isAdding}>
											{isAdding ? '...' : t('admin.steam.store.add')}
										</button>
									)}
								</div>
							</div>
						)
					})}
				</div>
			)}
		</div>
	)
}
