import { useTranslation } from 'react-i18next'
import { NetworkBackupStatus } from '../NetworkBackupStatus'
import { ActionRow } from './ActionRow'
import { useNetworkBackup } from '../useNetworkBackup'

export const NetworkSection = ({ disabled }: { disabled: boolean }) => {
	const { t } = useTranslation()
	const backup = useNetworkBackup()

	return (
		<section className='de-section'>
			<h2>{t('admin.dataExport.networkSyncTitle')}</h2>
			<div className='de-rows'>
				<ActionRow title={t('admin.dataExport.networkRowTitle')} text={t('admin.dataExport.networkSyncDesc')}>
					<button type='button' className='gdb-button' onClick={() => void backup.start(false)} disabled={disabled || !backup.canStart}>
						{backup.active && !backup.job?.fullExport ? t('admin.dataExport.syncing') : t('admin.dataExport.syncPartialBtn')}
					</button>
					<button
						type='button'
						className='gdb-text-button'
						onClick={() => void backup.start(true)}
						disabled={disabled || !backup.canStart}
						title={t('admin.dataExport.syncFullDesc')}>
						{backup.active && backup.job?.fullExport ? t('admin.dataExport.syncing') : t('admin.dataExport.syncFullBtn')}
					</button>
				</ActionRow>
				<NetworkBackupStatus backup={backup} />
			</div>
		</section>
	)
}
