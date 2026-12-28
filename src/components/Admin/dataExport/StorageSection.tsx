import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { clearImageCache } from '@/services/DataExportService'
import type { ShowMessage } from './types'
import { ActionRow } from './ActionRow'
import { ImageUrlPicker } from './ImageUrlPicker'

/** Image addresses and the proxy cache. */
export const StorageSection = ({ showMessage }: { showMessage: ShowMessage }) => {
	const { t } = useTranslation()
	const [clearingCache, setClearingCache] = useState(false)
	const [showImageUrlPicker, setShowImageUrlPicker] = useState(false)

	const handleClearImageCache = async () => {
		try {
			setClearingCache(true)
			const result = await clearImageCache()
			showMessage(t('admin.dataExport.cacheCleared', { count: result.deletedFiles }), 'success')
		} catch (error) {
			console.error('Clear image cache error:', error)
			showMessage(t('admin.dataExport.errorClearCache'), 'error')
		} finally {
			setClearingCache(false)
		}
	}

	return (
		<section className='de-section'>
			<h2>{t('admin.dataExport.folderAnalysisTitle')}</h2>
			<div className='de-rows'>
				<ActionRow title={t('admin.dataExport.urlsRowTitle')} text={t('admin.dataExport.imageUrlPickerDesc')}>
					<button type='button' className='gdb-button' aria-haspopup='dialog' onClick={() => setShowImageUrlPicker(true)}>
						{t('admin.dataExport.updateImageUrls')}
					</button>
				</ActionRow>
				<ActionRow title={t('admin.dataExport.cacheRowTitle')} text={t('admin.dataExport.clearImageCacheHelp')}>
					<button type='button' className='gdb-button' onClick={handleClearImageCache} disabled={clearingCache}>
						{clearingCache ? t('common.clearing') : t('admin.dataExport.clearImageCache')}
					</button>
				</ActionRow>
			</div>
			<ImageUrlPicker open={showImageUrlPicker} showMessage={showMessage} onClose={() => setShowImageUrlPicker(false)} />
		</section>
	)
}
