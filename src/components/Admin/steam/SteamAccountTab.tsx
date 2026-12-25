import { formatDate } from '@/utils/dateFormat/dateFormat'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import type { useSteamSyncJob } from '../useSteamSyncJob'
import { SteamSyncPanel } from '../SteamSyncPanel'
import type { useSteamAccount } from './useSteamAccount'

interface Props {
	isSteamLinked: boolean
	account: ReturnType<typeof useSteamAccount>
	syncJob: ReturnType<typeof useSteamSyncJob>
	onStartSync: () => void
}

export const SteamAccountTab = ({ isSteamLinked, account, syncJob, onStartSync }: Props) => {
	const { t } = useTranslation()
	const { profile, profileLoading } = useAppSelector((state) => state.steam)
	const { handleConnectSteam, handleManualLink, manualSteamId, setManualSteamId, manualLinkLoading, setUnlinkConfirmOpen } = account

	return !isSteamLinked ? (
		<div className='steam-connect-section'>
			<div className='steam-connect-card'>
				<h2>{t('admin.steam.account.connectTitle')}</h2>
				<p>{t('admin.steam.account.connectDesc')}</p>
				<button className='btn btn-steam' onClick={handleConnectSteam}>
					<img src='https://store.steampowered.com/favicon.ico' alt='' width={16} height={16} />
					{t('admin.steam.account.connectButton')}
				</button>
			</div>

			<form className='steam-connect-card steam-manual-form' onSubmit={handleManualLink}>
				<h2>{t('admin.steam.account.manualTitle')}</h2>
				<label htmlFor='manual-steam-id'>{t('admin.steam.account.manualLabel')}</label>
				<div className='steam-manual-row'>
					<input id='manual-steam-id' type='text' value={manualSteamId} onChange={(event) => setManualSteamId(event.target.value)} placeholder='7656119...' autoComplete='off' />
					<button className='btn btn-primary' type='submit' disabled={manualLinkLoading}>
						{manualLinkLoading ? t('admin.steam.account.manualSaving') : t('admin.steam.account.manualSave')}
					</button>
				</div>
				<p>{t('admin.steam.account.manualHint')}</p>
			</form>
		</div>
	) : (
		<div className='steam-linked-section'>
			{profileLoading ? (
				<p>{t('admin.steam.account.loadingProfile')}</p>
			) : profile ? (
				<div className='steam-profile'>
					{profile.steamAvatarUrl && <img src={profile.steamAvatarUrl} alt={profile.steamNickname} className='steam-avatar' />}
					<div className='steam-profile-info'>
						<h3>{profile.steamNickname}</h3>
						<p className='steam-id'>SteamID: {profile.steamId}</p>
						{profile.steamLinkedAt && <p className='steam-linked-date'>{t('admin.steam.account.linkedOn', { date: formatDate(profile.steamLinkedAt) })}</p>}
					</div>
				</div>
			) : null}

			<SteamSyncPanel job={syncJob.job} checking={syncJob.checking} starting={syncJob.starting} errorKey={syncJob.errorKey} onStart={onStartSync} onRefresh={syncJob.refresh} />
			<div className='steam-actions'>
				<button className='btn btn-danger' onClick={() => setUnlinkConfirmOpen(true)} disabled={syncJob.busy}>
					{t('admin.steam.account.disconnect')}
				</button>
			</div>
		</div>
	)
}
