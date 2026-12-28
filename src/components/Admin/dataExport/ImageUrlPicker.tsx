import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { updateImageUrls } from '@/services/DataExportService'
import { environment } from '@/environments'
import type { ShowMessage } from './types'

// The address the app itself is using, so no server or domain is written into the code.
const currentOrigin = () => {
	try {
		return new URL(environment.baseUrl, window.location.origin).origin
	} catch {
		return window.location.origin
	}
}

/** Changes where the pictures kept on the server open from. */
export const ImageUrlPicker = ({ open, showMessage, onClose }: { open: boolean; showMessage: ShowMessage; onClose: () => void }) => {
	const { t } = useTranslation()
	const [applying, setApplying] = useState(false)
	const [other, setOther] = useState(false)
	const [address, setAddress] = useState('')
	const here = currentOrigin()

	const save = async (event: React.FormEvent) => {
		event.preventDefault()
		try {
			setApplying(true)
			const result = await updateImageUrls(other ? address.trim() : here)
			// The server text is not translated; keep it in the console.
			if (result.nasWarning) console.warn(result.nasWarning)
			showMessage(
				[
					result.updatedGames ? t('admin.dataExport.imageUrlsResult', { count: result.updatedGames }) : t('admin.dataExport.imageUrlsNothing'),
					...(result.nasAccessible ? [] : [t('admin.dataExport.imageUrlNasWarning')]),
				].join('\n'),
				result.nasAccessible ? 'success' : 'error'
			)
		} catch (error) {
			console.error('Update image URLs error:', error)
			showMessage(t('admin.dataExport.msgImageUrlsError'), 'error')
		} finally {
			setApplying(false)
			onClose()
		}
	}

	return (
		<CollectionSheet
			open={open}
			onClose={onClose}
			closeDisabled={applying}
			title={t('admin.dataExport.urlsRowTitle')}
			className='image-url-sheet'
			footer={
				<>
					<button type='button' className='gdb-button' onClick={onClose} disabled={applying}>
						{t('admin.crud.cancel')}
					</button>
					<button type='submit' form='image-url-form' className='gdb-button gdb-button--primary' disabled={applying}>
						{t(applying ? 'admin.dataExport.imageUrlApplying' : 'admin.dataExport.imageUrlApplyBtn')}
					</button>
				</>
			}>
			<form id='image-url-form' className='gdb-form' onSubmit={save}>
				<p>{t('admin.dataExport.imageUrlExplain')}</p>
				<label className='gdb-check-label'>
					<input type='radio' name='image-url' checked={!other} onChange={() => setOther(false)} />
					<span>
						{t('admin.dataExport.imageUrlPresetCurrent')}
						<small>{here}</small>
					</span>
				</label>
				<label className='gdb-check-label'>
					<input type='radio' name='image-url' checked={other} onChange={() => setOther(true)} />
					{t('admin.dataExport.imageUrlCustomLabel')}
				</label>
				{other && (
					<input
						type='url'
						required
						autoFocus
						value={address}
						placeholder='https://'
						aria-label={t('admin.dataExport.imageUrlCustomLabel')}
						onChange={(event) => setAddress(event.target.value)}
					/>
				)}
				<p className='gdb-hint'>{t('admin.dataExport.imageUrlKeeps')}</p>
			</form>
		</CollectionSheet>
	)
}
