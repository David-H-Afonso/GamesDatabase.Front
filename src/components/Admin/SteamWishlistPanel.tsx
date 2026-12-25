import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import { useAddToGdb } from './wishlist/useAddToGdb'
import { useDealForge } from './wishlist/useDealForge'
import { useWishlistData } from './wishlist/useWishlistData'
import { useWishlistImport } from './wishlist/useWishlistImport'
import { useWishlistView } from './wishlist/useWishlistView'
import { WishlistDetail } from './wishlist/WishlistDetail'
import { WishlistList, WishlistPagination } from './wishlist/WishlistList'
import { AddSheet, DealForgeSheet, ImportChoices, ImportSheet } from './wishlist/WishlistSheets'
import { WishlistStatus } from './wishlist/WishlistStatus'
import { WishlistActions, WishlistToolbar } from './wishlist/WishlistToolbar'
import './wishlist/Wishlist.scss'

export function SteamWishlistPanel() {
	const { t } = useTranslation()
	const data = useWishlistData()
	const { items, loading, error, setError, setItems, refresh, prices, analysis, active, startingAnalysis, startAnalysis } = data
	const view = useWishlistView(items, prices, analysis)
	const imports = useWishlistImport(setError, refresh)
	const dealForge = useDealForge(setError)
	const gdb = useAddToGdb(setItems, setError)
	const [selecting, setSelecting] = useState(false)
	const [sheet, setSheet] = useState<'import' | 'dealForge'>()
	const [detailId, setDetailId] = useState<number>()
	const detail = items.find((item) => item.appId === detailId)
	const { result } = imports
	const sheetOpen = !!sheet || !!detail || !!gdb.addItem
	const empty = !loading && !items.length

	const open = (next: () => void) => {
		setError('')
		next()
	}
	const add = (item: SteamWishlistItem) => {
		setDetailId(undefined)
		void gdb.prepareAdd(item)
	}
	const changeSelecting = (next: boolean) => {
		setSelecting(next)
		if (!next) view.setSelected(new Set())
	}
	// A finished import closes its sheet, so the summary and the list are what remains.
	useEffect(() => {
		if (result) setSheet(undefined)
	}, [result])

	return (
		<section className='wl' aria-labelledby='steam-wishlist-title'>
			<header className='wl-head'>
				<h1 id='steam-wishlist-title'>{t('admin.steam.wishlist.resultsTitle')}</h1>
				{items.length > 0 && (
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
					{t('admin.steam.wishlist.imported', { total: result.total, added: result.added, updated: result.updated, removed: result.removed })}{' '}
					{result.readStatus && t(`admin.steam.wishlist.readStatus.${result.readStatus}`)}{' '}
					{result.pagesRead != null && t('admin.steam.wishlist.pagesRead', { count: result.pagesRead })}
				</p>
			)}
			{loading && !items.length && (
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
						<WishlistList data={data} view={view} selecting={selecting} onDetail={(item) => open(() => setDetailId(item.appId))} onAdd={add} />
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
			{detail && <WishlistDetail item={detail} data={data} onClose={() => setDetailId(undefined)} onAdd={() => add(detail)} />}
			<AddSheet gdb={gdb} error={error} />
		</section>
	)
}
