import { useTranslation } from 'react-i18next'
import { useAddToGdb } from './wishlist/useAddToGdb'
import { useDealForge } from './wishlist/useDealForge'
import { useWishlistData } from './wishlist/useWishlistData'
import { useWishlistImport } from './wishlist/useWishlistImport'
import { useWishlistView } from './wishlist/useWishlistView'
import { WishlistSidebar } from './wishlist/WishlistSidebar'
import { WishlistTable } from './wishlist/WishlistTable'
import { WishlistToolbar } from './wishlist/WishlistToolbar'

export function SteamWishlistPanel() {
	const { t } = useTranslation()
	const data = useWishlistData()
	const { items, loading, error, setError, setItems, refresh, prices, analysis } = data
	const view = useWishlistView(items, prices, analysis)
	const imports = useWishlistImport(setError, refresh)
	const dealForge = useDealForge(setError)
	const adding = useAddToGdb(setItems, setError)
	const { result } = imports
	const changeMarket = (country: string) => {
		data.changeCountry(country)
		view.setPage(0)
	}

	return (
		<section className='steam-wishlist-panel' aria-labelledby='steam-wishlist-title'>
			<header className='steam-wishlist-header'>
				<div>
					<h2 id='steam-wishlist-title'>{t('admin.steam.wishlist.title')}</h2>
					<p>{t('admin.steam.wishlist.subtitle')}</p>
				</div>
				<div className='steam-wishlist-total'>
					<strong>{items.length.toLocaleString()}</strong>
					<span>{t('admin.steam.wishlist.savedGames', { count: items.length })}</span>
				</div>
			</header>
			<div className='steam-wishlist-workspace'>
				<WishlistSidebar data={data} imports={imports} dealForge={dealForge} onMarketChange={changeMarket} />
				<div className='steam-wishlist-main'>
					{loading && <p role='status'>{t('admin.steam.wishlist.loading')}</p>}
					{error && (
						<div role='alert' className='alert alert--error'>
							{error}
						</div>
					)}
					{result && (
						<p role='status'>
							{t('admin.steam.wishlist.imported', {
								total: result.total,
								added: result.added,
								updated: result.updated,
								removed: result.removed,
							})}{' '}
							{result.readStatus && t(`admin.steam.wishlist.readStatus.${result.readStatus}`)}{' '}
							{result.pagesRead != null && t('admin.steam.wishlist.pagesRead', { count: result.pagesRead })}
						</p>
					)}
					{!loading && !items.length && (
						<div className='steam-wishlist-empty'>
							<h3>{t('admin.steam.wishlist.empty')}</h3>
							<p>{t('admin.steam.wishlist.emptyHint')}</p>
						</div>
					)}
					{items.length > 0 && (
						<section className='steam-wishlist-results' aria-labelledby='steam-wishlist-results-title'>
							<WishlistToolbar data={data} view={view} />
							<WishlistTable data={data} view={view} adding={adding} />
						</section>
					)}
				</div>
			</div>
		</section>
	)
}
