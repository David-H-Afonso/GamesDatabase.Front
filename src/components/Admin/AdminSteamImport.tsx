import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { fetchSteamLibrary, clearLastImportResult, fetchSteamProfile, clearSteamError } from '@/store/features/steam/steamSlice'
import { ConfirmDialog, Toast } from '@/components/elements'
import './AdminSteam.scss'
import './AdminSteamImport.scss'
import { useSteamSyncJob } from './useSteamSyncJob'
import { SteamWishlistPanel } from './SteamWishlistPanel'
import { SteamDateReview } from '@/components/Collection/SteamDateReview'
import { steamErrorKey } from '@/utils/steamErrors'
import { useSteamAccount } from './steam/useSteamAccount'
import { useSteamLibraryImport } from './steam/useSteamLibraryImport'
import { useStoreSearch } from './steam/useStoreSearch'
import { useMatchSuggestions } from './steam/useMatchSuggestions'
import { SteamAccountTab } from './steam/SteamAccountTab'
import { SteamLibraryTab } from './steam/SteamLibraryTab'
import { SteamStoreTab } from './steam/SteamStoreTab'
import { SteamSuggestionsTab } from './steam/SteamSuggestionsTab'

type ActiveTab = 'account' | 'library' | 'wishlist' | 'suggestions' | 'store' | 'storeSuggestions' | 'dateSuggestions'

export const AdminSteamImport = () => {
	const dispatch = useAppDispatch()
	const { t } = useTranslation()
	const authUser = useAppSelector((state) => state.auth.user)
	const { library, error } = useAppSelector((state) => state.steam)
	const [activeTab, setActiveTab] = useState<ActiveTab>('account')
	const [message, setMessage] = useState<string | null>(null)
	const [isSuccess, setIsSuccess] = useState(true)
	const [noGamesToast, setNoGamesToast] = useState(false)
	const isSteamLinked = !!authUser?.steamId
	const syncJob = useSteamSyncJob(authUser?.id, isSteamLinked)

	const notify = (text: string | null, success?: boolean) => {
		setMessage(text)
		if (success !== undefined) setIsSuccess(success)
	}
	// Each flow keeps its state here, so changing tabs loses neither selections nor results.
	const account = useSteamAccount(notify, () => setActiveTab('account'))
	const libraryImport = useSteamLibraryImport(notify, () => setNoGamesToast(true))
	const storeSearch = useStoreSearch()
	const suggestions = useMatchSuggestions('library', isSteamLinked && activeTab === 'suggestions', notify)
	const storeSuggestions = useMatchSuggestions('store', isSteamLinked && activeTab === 'storeSuggestions', notify)
	const { unlinkConfirmOpen, setUnlinkConfirmOpen, handleUnlink } = account

	useEffect(() => {
		if (isSteamLinked) {
			dispatch(fetchSteamLibrary())
			dispatch(fetchSteamProfile())
		}
		return () => {
			dispatch(clearLastImportResult())
		}
	}, [dispatch, isSteamLinked])

	const handleClearError = () => {
		dispatch(clearSteamError())
		setMessage(null)
	}

	// Set of appIds already in GDB (from current library)
	const libraryAppIds = new Set(library.filter((g) => g.gdbGameId).map((g) => g.appId))

	return (
		<div className='admin-steam admin-steam-import'>
			<h1 className='admin-page-title'>Steam</h1>

			<ConfirmDialog
				isOpen={unlinkConfirmOpen}
				title={t('admin.steam.unlinkConfirmTitle')}
				message={t('admin.steam.unlinkConfirmMessage')}
				variant='danger'
				onConfirm={handleUnlink}
				onCancel={() => setUnlinkConfirmOpen(false)}
			/>
			<Toast isOpen={noGamesToast} message={t('admin.steam.noGamesSelected')} type='warning' onClose={() => setNoGamesToast(false)} />

			<div className='import-tabs'>
				<button className={`tab-btn${activeTab === 'account' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('account')}>
					{t('admin.steam.tabsAccount')}
				</button>
				<button className={`tab-btn${activeTab === 'library' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('library')} disabled={!isSteamLinked}>
					{t('admin.steam.tabsLibrary')}
				</button>
				<button className={`tab-btn${activeTab === 'wishlist' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('wishlist')} disabled={!isSteamLinked}>
					{t('admin.steam.tabs.wishlist')}
				</button>
				<button className={`tab-btn${activeTab === 'suggestions' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('suggestions')} disabled={!isSteamLinked}>
					{t('admin.steam.tabsSuggestions')}
				</button>
				<button className={`tab-btn${activeTab === 'store' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('store')} disabled={!isSteamLinked}>
					{t('admin.steam.tabsStore')}
				</button>
				<button className={`tab-btn${activeTab === 'storeSuggestions' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('storeSuggestions')} disabled={!isSteamLinked}>
					{t('admin.steam.tabs.storeSuggestions')}
				</button>
				<button className={`tab-btn${activeTab === 'dateSuggestions' ? ' tab-btn--active' : ''}`} onClick={() => setActiveTab('dateSuggestions')} disabled={!isSteamLinked}>
					{t('admin.steam.tabs.dateSuggestions')}
				</button>
			</div>

			{(activeTab === 'account' || !isSteamLinked) && (error || message) && (
				<div className={`alert ${isSuccess && !error ? 'alert--success' : 'alert--error'}`} role={isSuccess && !error ? 'status' : 'alert'}>
					<button type='button' className='steam-alert-dismiss' aria-label={t('common.close')} onClick={handleClearError}>
						×
					</button>
					{error ? t(steamErrorKey(error)) : message}
				</div>
			)}

			{activeTab !== 'account' && isSteamLinked && (error || (!isSuccess && message)) && (
				<div className='alert alert--error' role='alert'>
					<button type='button' className='steam-alert-dismiss' aria-label={t('common.close')} onClick={handleClearError}>
						×
					</button>
					{!isSuccess && message ? message : t(steamErrorKey(error))}
				</div>
			)}

			{activeTab === 'account' || !isSteamLinked ? (
				<SteamAccountTab
					isSteamLinked={isSteamLinked}
					account={account}
					syncJob={syncJob}
					onStartSync={() => {
						handleClearError()
						void syncJob.start()
					}}
				/>
			) : activeTab === 'wishlist' ? (
				<SteamWishlistPanel />
			) : activeTab === 'store' ? (
				<SteamStoreTab search={storeSearch} libraryAppIds={libraryAppIds} />
			) : activeTab === 'storeSuggestions' ? (
				<div className='suggestions-view'>
					<SteamSuggestionsTab view={storeSuggestions} />
				</div>
			) : activeTab === 'dateSuggestions' ? (
				<SteamDateReview />
			) : activeTab === 'suggestions' ? (
				<div className='suggestions-view'>
					<SteamSuggestionsTab view={suggestions} />
				</div>
			) : (
				<SteamLibraryTab view={libraryImport} />
			)}
		</div>
	)
}

export default AdminSteamImport
