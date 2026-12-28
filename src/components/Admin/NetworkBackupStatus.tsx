import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { useNetworkBackup } from './useNetworkBackup'

export const NetworkBackupStatus = ({ backup }: { backup: ReturnType<typeof useNetworkBackup> }) => {
	const { t, i18n } = useTranslation()
	const { job, active, problem, refresh, cancel } = backup
	if (!job && !problem) return null

	const date = job?.finishedAt ? new Date(job.finishedAt).toLocaleString(i18n.language) : ''
	const describe = () => {
		if (!job) return ''
		if (job.state === 'queued') return t('admin.dataExport.netQueued')
		if (job.state === 'running') {
			if (job.cancelRequested) return t('admin.dataExport.netCancelling')
			return job.totalGames > 0 ? t('admin.dataExport.netRunning', { processed: job.processedGames, total: job.totalGames }) : t('admin.dataExport.netPreparing')
		}
		if (job.state === 'completed' && job.result) {
			const { gamesSynced: synced, gamesSkipped: skipped, imagesFailed: failed } = job.result.stats
			return t('admin.dataExport.netCompleted', { date, synced, skipped, failed })
		}
		if (job.state === 'cancelled') return t('admin.dataExport.netCancelled', { date })
		if (job.state === 'interrupted') return t('admin.dataExport.netInterrupted', { date })
		return job.error === 'syncAlreadyRunning' ? t('admin.dataExport.netBusy') : t('admin.dataExport.netFailed', { date })
	}
	const failedImages = job?.result?.failedImages ?? []
	const omittedRows = job?.result?.omittedRows ?? []

	return (
		<div className='de-row'>
			<div role='status'>
				<h3>{t('admin.dataExport.netStatusTitle')}</h3>
				{job && <p>{describe()}</p>}
				{job?.state === 'running' && job.totalGames > 0 && <progress value={job.processedGames} max={job.totalGames} aria-label={t('admin.dataExport.netStatusTitle')} />}
				{problem && <p>{t(`admin.dataExport.netProblem.${problem}`)}</p>}
				{omittedRows.length > 0 && (
					<details>
						<summary>{t('admin.dataImport.exportOmitted', { count: omittedRows.length })}</summary>
						<ul>
							{omittedRows.map((row, index) => (
								<li key={index}>{row}</li>
							))}
						</ul>
					</details>
				)}
				{failedImages.length > 0 && (
					<details>
						<summary>{t('admin.dataExport.netFailedImages', { count: failedImages.length })}</summary>
						<ul className='de-failed'>
							{failedImages.map((item, index) => (
								<li key={index}>
									{item.id ? <Link to={`/${item.kind === 'playlist' ? 'playlists' : 'games'}/${item.id}`}>{item.gameName}</Link> : item.gameName}
									<span>{item.imageTypes.map((type) => t(`admin.dataExport.field.${type}`)).join(', ')}</span>
									{item.reason && <small>{t(`admin.dataExport.failedReason.${item.reason}`)}</small>}
								</li>
							))}
						</ul>
					</details>
				)}
			</div>
			{problem === 'status' ? (
				<button type='button' className='gdb-button' onClick={() => void refresh()}>
					{t('admin.dataExport.netCheckAgain')}
				</button>
			) : (
				active && (
					<button type='button' className='gdb-button' onClick={() => void cancel()} disabled={job?.cancelRequested}>
						{t('admin.dataExport.netCancel')}
					</button>
				)
			)}
		</div>
	)
}
