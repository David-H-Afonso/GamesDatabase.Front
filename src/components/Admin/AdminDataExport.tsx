import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/elements'
import { AdminDataExportInstructions } from './AdminDataExportInstructions'
import type { AskConfirm, ShowMessage } from './dataExport/types'
import { useDataAnalysis } from './dataExport/useDataAnalysis'
import { DatabaseSection } from './dataExport/DatabaseSection'
import { NetworkSection } from './dataExport/NetworkSection'
import { StorageSection } from './dataExport/StorageSection'
import { DuplicatesSection } from './dataExport/DuplicatesSection'
import '@/components/Collection/CollectionControls.scss'
import './AdminDataExport.scss'

export const AdminDataExport: React.FC = () => {
	const { t } = useTranslation()
	// The network copy waits while the database is being exported or imported.
	const [databaseBusy, setDatabaseBusy] = useState(false)
	const [message, setMessage] = useState<string | null>(null)
	const [messageType, setMessageType] = useState<'success' | 'error'>('success')
	const [confirmDialog, setConfirmDialog] = useState<{ title: string; message: React.ReactNode; variant: 'danger' | 'primary'; resolve: (value: boolean) => void } | null>(null)

	const askConfirm: AskConfirm = (title, message, variant = 'danger') => new Promise<boolean>((resolve) => setConfirmDialog({ title, message, variant, resolve }))

	const resolveConfirm = (value: boolean) => {
		setConfirmDialog((current) => {
			current?.resolve(value)
			return null
		})
	}

	const showMessage: ShowMessage = (text, type) => {
		setMessage(text)
		setMessageType(type)
	}

	const closeMessage = () => {
		setMessage(null)
	}

	const analysis = useDataAnalysis(askConfirm, showMessage)

	return (
		<div className='admin-data-export'>
			<div className='admin-header'>
				<h1>{t('admin.dataExport.title')}</h1>
			</div>

			{message && (
				<div className={`alert alert-${messageType}`}>
					<button className='alert-close' onClick={closeMessage} aria-label={t('common.close')}>
						×
					</button>
					<pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{message}</pre>
				</div>
			)}

			{/* Instructions Section */}
			<AdminDataExportInstructions />

			<div className='export-import-sections'>
				<DatabaseSection askConfirm={askConfirm} showMessage={showMessage} onBusy={setDatabaseBusy} />
				<NetworkSection disabled={databaseBusy} />
				<StorageSection analysis={analysis} showMessage={showMessage} />
				<DuplicatesSection analysis={analysis} />
			</div>

			<ConfirmDialog
				isOpen={confirmDialog !== null}
				title={confirmDialog?.title ?? ''}
				message={confirmDialog?.message ?? ''}
				variant={confirmDialog?.variant ?? 'danger'}
				onConfirm={() => resolveConfirm(true)}
				onCancel={() => resolveConfirm(false)}
			/>
		</div>
	)
}

export default AdminDataExport
