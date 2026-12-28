import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { exportFullDatabase, downloadBlob, getExportOmissions } from '@/services/DataExportService'
import { FullImport } from '../FullImport'
import { ActionRow } from './ActionRow'
import type { AskConfirm, ShowMessage } from './types'

interface Props {
	askConfirm: AskConfirm
	showMessage: ShowMessage
	onBusy: (busy: boolean) => void
}

/** The full copy of the library: download it or import it back. */
export const DatabaseSection = ({ askConfirm, showMessage, onBusy }: Props) => {
	const { t } = useTranslation()
	const [loading, setLoading] = useState(false)
	const [importing, setImporting] = useState(false)

	const handleExportFullDatabase = async () => {
		try {
			setLoading(true)
			onBusy(true)
			let omitted = 0
			const blob = await exportFullDatabase((count) => (omitted = count))
			const filename = `database_export_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`
			downloadBlob(blob, filename)
			if (omitted === 0) showMessage(t('admin.dataExport.exportSuccess'), 'success')
			else {
				const rows = await getExportOmissions().catch(() => [])
				showMessage([t('admin.dataImport.exportOmitted', { count: omitted }), ...rows.map((row) => `- ${row}`)].join('\n'), 'error')
			}
		} catch (error) {
			console.error('Full export error:', error)
			showMessage(t('admin.dataExport.msgExportError'), 'error')
		} finally {
			setLoading(false)
			onBusy(false)
		}
	}

	const handleImporting = (busy: boolean) => {
		setImporting(busy)
		onBusy(busy)
	}

	return (
		<section className='de-section'>
			<h2>{t('admin.dataExport.dbSectionTitle')}</h2>
			<div className='de-rows'>
				<ActionRow
					title={t('admin.dataExport.exportDbTitle')}
					text={t('admin.dataExport.exportDbDesc')}
					moreLabel={t('admin.dataExport.exportDbMore')}
					more={[t('admin.dataExport.exportDbIncludes'), t('admin.dataExport.exportDbExcludes'), t('admin.dataExport.exportDbPrivacy')]}>
					<button type='button' className='gdb-button gdb-button--primary' onClick={handleExportFullDatabase} disabled={loading || importing}>
						{loading ? t('admin.dataExport.exporting') : t('admin.dataExport.exportBtn')}
					</button>
				</ActionRow>
				<FullImport disabled={loading} onBusy={handleImporting} askConfirm={askConfirm} showMessage={showMessage} />
			</div>
		</section>
	)
}
