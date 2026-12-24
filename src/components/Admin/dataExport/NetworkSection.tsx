import { useTranslation } from 'react-i18next'
import { NetworkBackupStatus } from '../NetworkBackupStatus'
import { useNetworkBackup } from '../useNetworkBackup'

export const NetworkSection = ({ disabled }: { disabled: boolean }) => {
	const { t } = useTranslation()
	const backup = useNetworkBackup()

	return (
		<section className='de-section'>
			<header className='de-head'>
				<h2>{t('admin.dataExport.networkSyncTitle')}</h2>
				<p>{t('admin.dataExport.networkSyncDesc')}</p>
			</header>
			<div className='de-rows'>
				<div className='de-row'>
					<div>
						<h3>{t('admin.dataExport.syncFullTitle')}</h3>
						<p>{t('admin.dataExport.syncFullDesc')}</p>
					</div>
					<button type='button' className='gdb-button' onClick={() => void backup.start(true)} disabled={disabled || !backup.canStart}>
						{backup.active && backup.job?.fullExport ? t('admin.dataExport.syncing') : t('admin.dataExport.syncFullBtn')}
					</button>
				</div>
				<div className='de-row'>
					<div>
						<h3>{t('admin.dataExport.syncPartialTitle')}</h3>
						<p>{t('admin.dataExport.syncPartialDesc')}</p>
					</div>
					<button type='button' className='gdb-button' onClick={() => void backup.start(false)} disabled={disabled || !backup.canStart}>
						{backup.active && !backup.job?.fullExport ? t('admin.dataExport.syncing') : t('admin.dataExport.syncPartialBtn')}
					</button>
				</div>
				<NetworkBackupStatus backup={backup} />
			</div>
		</section>
	)
}
