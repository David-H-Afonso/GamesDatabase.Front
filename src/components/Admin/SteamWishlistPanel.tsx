import { Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { useCollectionDetails } from '@/components/Collection/collectionDetailsContext'
import { Toast } from '@/components/elements/Toast/Toast'
import type { BulkEditData } from '@/components/Home/components/BulkEditModal'
import { bulkUpdateGames, getGameById } from '@/services/GamesService/GamesService'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import { lazyPart } from '@/utils/lazyPart'
import { useAddToGdb } from './wishlist/useAddToGdb'
import { useDealForge } from './wishlist/useDealForge'
import { useWishlistData } from './wishlist/useWishlistData'
import { useWishlistImport } from './wishlist/useWishlistImport'
import { useWishlistView } from './wishlist/useWishlistView'
import { MarkSheet } from './wishlist/MarkSheet'
import { useKeptScroll } from './wishlist/useKeptScroll'
import { WishlistDetail } from './wishlist/WishlistDetail'
import { WishlistList, WishlistPagination } from './wishlist/WishlistList'
import { AddSheet, DealForgeSheet, ImportChoices, ImportSheet } from './wishlist/WishlistSheets'
import { WishlistProgress, WishlistStatus } from './wishlist/WishlistStatus'
import { WishlistActions, WishlistToolbar } from './wishlist/WishlistToolbar'
import './wishlist/Wishlist.scss'

const BulkEditModal = lazyPart(() => import('@/components/Home/components/BulkEditModal'))

export function SteamWishlistPanel() {
	const { t } = useTranslation()
	const data = useWishlistData()
	const { items, allItems, loading, error, setError, setItems, refresh, prices, analysis, active, startingAnalysis, startAnalysis } = data
	const view = useWishlistView(items, prices, analysis, data.sources)
	const imports = useWishlistImport(setError, refresh)
	const dealForge = useDealForge(setError)
	const gdb = useAddToGdb(setItems, setError)
	const [selecting, setSelecting] = useState(false)
	const [sheet, setSheet] = useState<'import' | 'dealForge'>()
	const [detailId, setDetailId] = useState<number>()
	const [markId, setMarkId] = useState<number>()
	const [hidden, setHidden] = useState<SteamWishlistItem>()
	const [editing, setEditing] = useState(false)
	const [edited, setEdited] = useState('')
	const gameDetails = useCollectionDetails()
	const navigate = useNavigate()
	const detail = allItems.find((item) => item.appId === detailId)
	const marking = allItems.find((item) => item.appId === markId)
	const { result } = imports
	const sheetOpen = !!sheet || !!detail || !!marking || gdb.addItems.length > 0
	const chosen = items.filter((item) => view.selected.has(item.appId))
	const chosenInGdb = chosen.flatMap((item) => item.gdbGameId ?? [])
	const chosenToAdd = chosen.filter((item) => !item.gdbGameId)
	const empty = !loading && !allItems.length
	useKeptScroll(items.length > 0)

	const open = (next: () => void) => {
		setError('')
		next()
	}
	const add = (item: SteamWishlistItem) => {
		setDetailId(undefined)
		void gdb.prepareAdd([item])
	}
	/** The game opens over the list, so closing it comes back to the same place. */
	const openGame = async (item: SteamWishlistItem) => {
		setError('')
		try {
			const game = await getGameById(item.gdbGameId!)
			setDetailId(undefined)
			if (gameDetails) gameDetails.open(game)
			else navigate(`/games/${game.id}`)
		} catch {
			setError(t('admin.steam.wishlist.openError'))
		}
	}
	const setOwned = async (item: SteamWishlistItem, owned: boolean) => {
		setError('')
		try {
			await data.setOwned(item.appId, owned)
			setHidden(owned ? item : undefined)
		} catch {
			setError(t('admin.steam.wishlist.saveError'))
		}
	}
	const editChosen = async (updates: BulkEditData) => {
		const { updatedCount, totalRequested } = await bulkUpdateGames({ gameIds: chosenInGdb, ...updates })
		setEdited(t('home.bulkUpdateSuccess', { updated: updatedCount, total: totalRequested }))
	}
	const changeSelecting = (next: boolean) => {
		setSelecting(next)
		if (!next) view.setSelected(new Set())
	}
	// A finished import closes its sheet, so the summary and the list are what remains.
	useEffect(() => {
		if (result) setSheet(undefined)
	}, [result])

	const changes =
		result &&
		(['added', 'updated', 'removed'] as const)
			.filter((kind) => result[kind])
			.map((kind) => t(`admin.steam.wishlist.changes.${kind}`, { count: result[kind] }))
			.join(', ')

	return (
		<section className='wl' aria-labelledby='steam-wishlist-title'>
			<header className='wl-head'>
				<div className='wl-head__title'>
					<h1 id='steam-wishlist-title'>{t('admin.steam.wishlist.resultsTitle')}</h1>
					{allItems.length > 0 && <span>{t('admin.steam.wishlist.jobSummary', { count: items.length })}</span>}
				</div>
				{allItems.length > 0 && (
					<>
						<WishlistStatus
							data={data}
							onMarketChange={(country) => {
								data.changeCountry(country)
								view.setPage(0)
							}}
						/>
						<WishlistActions data={data} view={view} onImport={() => open(() => setSheet('import'))} onDealForge={() => open(() => setSheet('dealForge'))} />
					</>
				)}
			</header>
			<WishlistProgress data={data} />
			{error && !sheetOpen && (
				<div role='alert' className='wl-error'>
					<span>{error}</span>
					<button type='button' className='gdb-text-button' onClick={() => void refresh()}>
						{t('admin.steam.wishlist.reload')}
					</button>
				</div>
			)}
			{result && (
				<p role='status' className='wl-result'>
					{[
						changes ? t('admin.steam.wishlist.imported', { changes }) : t('admin.steam.wishlist.importedSame'),
						result.owned ? t('admin.steam.wishlist.importedOwned', { count: result.owned }) : '',
						result.readStatus && result.readStatus !== 'complete' ? t(`admin.steam.wishlist.readStatus.${result.readStatus}`) : '',
					]
						.filter(Boolean)
						.join(' ')}
				</p>
			)}
			{loading && !allItems.length && (
				<div className='wl-loading' role='status'>
					<span className='sr-only'>{t('admin.steam.wishlist.loading')}</span>
					{Array.from({ length: 6 }, (_, index) => (
						<span key={index} aria-hidden='true' />
					))}
				</div>
			)}
			{empty && !error && (
				<div className='wl-empty'>
					<h2>{t('admin.steam.wishlist.empty')}</h2>
					<p>{t('admin.steam.wishlist.emptyHint')}</p>
					<ImportChoices imports={imports} loading={loading} primary />
				</div>
			)}
			{items.length > 0 && (
				<>
					<WishlistToolbar data={data} view={view} selecting={selecting} onSelecting={changeSelecting} />
					{view.visibleItems.length > 0 ? (
						<WishlistList
							data={data}
							view={view}
							selecting={selecting}
							onDetail={(item) => open(() => setDetailId(item.appId))}
							onAdd={add}
							onOpen={(item) => void openGame(item)}
							onMark={(item) => open(() => setMarkId(item.appId))}
							onOwned={(item, owned) => void setOwned(item, owned)}
						/>
					) : (
						<div className='wl-empty' role='status'>
							<p>{t(view.onlyBuys && !view.query && !view.activeFilterCount ? 'admin.steam.wishlist.noBuys' : 'admin.steam.wishlist.noMatches')}</p>
							<button type='button' className='gdb-button' onClick={view.resetFilters}>
								{t('admin.steam.wishlist.resetFilters')}
							</button>
						</div>
					)}
					<WishlistPagination view={view} />
					{Object.values(data.analysis).some((game) => game.keyPrices) && (
						<p className='wl-credit'>
							{t('admin.steam.wishlist.keyPricesFrom')}{' '}
							<a className='wl-source__link' href='https://gg.deals/' target='_blank' rel='noreferrer'>
								GG.deals
							</a>
						</p>
					)}
					{view.selectedIds.length > 0 && (
						<div className='wl-selection' role='region' aria-label={t('admin.steam.wishlist.selection')}>
							<strong>{t('admin.steam.wishlist.selectedCount', { count: view.selectedIds.length })}</strong>
							{chosenToAdd.length > 0 && (
								<button type='button' className='gdb-button' aria-haspopup='dialog' onClick={() => void gdb.prepareAdd(chosenToAdd)}>
									{t('admin.steam.wishlist.addSelection', { count: chosenToAdd.length })}
								</button>
							)}
							{chosenInGdb.length > 0 && (
								<button type='button' className='gdb-button' aria-haspopup='dialog' onClick={() => open(() => setEditing(true))}>
									{t(`admin.steam.wishlist.${chosenToAdd.length ? 'editInGdb' : 'editSelection'}`, { count: chosenInGdb.length })}
								</button>
							)}
							<button type='button' className='gdb-button' disabled={active || startingAnalysis} onClick={() => void startAnalysis(view.selectedIds)}>
								{t('admin.steam.wishlist.analyzeSelection', { count: view.selectedIds.length })}
							</button>
							<button type='button' className='gdb-text-button' onClick={() => view.setSelected(new Set())}>
								{t('admin.steam.wishlist.clearSelection')}
							</button>
						</div>
					)}
				</>
			)}
			{sheet === 'import' && <ImportSheet imports={imports} loading={loading} error={error} onClose={() => setSheet(undefined)} />}
			{sheet === 'dealForge' && <DealForgeSheet dealForge={dealForge} error={error} onClose={() => setSheet(undefined)} />}
			{detail && (
				<WishlistDetail
					item={detail}
					data={data}
					onClose={() => setDetailId(undefined)}
					onAdd={() => add(detail)}
					onOpen={() => void openGame(detail)}
					onMark={() => open(() => setMarkId(detail.appId))}
				/>
			)}
			{marking && <MarkSheet item={marking} data={data} onClose={() => setMarkId(undefined)} />}
			{hidden && (
				<div className='wl-toast' role='status'>
					<span>{t('admin.steam.wishlist.hiddenOwned', { name: hidden.name })}</span>
					<button type='button' className='gdb-text-button' onClick={() => void setOwned(hidden, false)}>
						{t('admin.steam.wishlist.undo')}
					</button>
					<button type='button' className='gdb-icon-button' aria-label={t('common.close')} onClick={() => setHidden(undefined)}>
						<CollectionIcon name='close' />
					</button>
				</div>
			)}
			<AddSheet gdb={gdb} error={error} />
			{editing && (
				<Suspense fallback={null}>
					<BulkEditModal isOpen onClose={() => setEditing(false)} selectedCount={chosenInGdb.length} onSave={editChosen} />
				</Suspense>
			)}
			<Toast isOpen={!!edited} message={edited} type='success' onClose={() => setEdited('')} />
		</section>
	)
}
