import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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

/** Rewrites the stored image addresses to the server's configured one, this one or another. */
export const ImageUrlPicker = ({ showMessage, onBusy, onDone }: { showMessage: ShowMessage; onBusy: (busy: boolean) => void; onDone: () => void }) => {
	const { t } = useTranslation()
	const [applying, setApplying] = useState(false)
	const [selectedPreset, setSelectedPreset] = useState('')
	const [customImageBaseUrl, setCustomImageBaseUrl] = useState('')

	const presets = [
		{ key: 'server', label: t('admin.dataExport.imageUrlPresetServer'), url: '' },
		{ key: 'current', label: t('admin.dataExport.imageUrlPresetCurrent'), url: currentOrigin() },
	]
	const effectiveImageBaseUrl = selectedPreset ? (presets.find((p) => p.key === selectedPreset)?.url ?? '') : customImageBaseUrl.trim()

	const handleUpdateImageUrls = async () => {
		try {
			setApplying(true)
			onBusy(true)
			const result = await updateImageUrls(selectedPreset === 'server' ? undefined : effectiveImageBaseUrl || undefined)
			let message = t('admin.dataExport.imageUrlsResult', {
				total: result.totalGames,
				updated: result.updatedGames,
				skipped: result.skippedGames,
				correct: result.alreadyCorrect,
				noImages: result.noImagesFound,
			})
			if (!result.nasAccessible) {
				// The server text is not translated; keep it in the console.
				if (result.nasWarning) console.warn(result.nasWarning)
				message += `\n\n⚠ ${t('admin.dataExport.imageUrlNasWarning')}`
			}
			showMessage(message, 'success')
			onDone()
		} catch (error) {
			console.error('Update image URLs error:', error)
			showMessage(t('admin.dataExport.msgImageUrlsError'), 'error')
		} finally {
			setApplying(false)
			onBusy(false)
		}
	}

	return (
		<div className='image-url-picker'>
			<div className='image-url-picker__presets'>
				{presets.map((preset) => (
					<button
						key={preset.key}
						className={`image-url-picker__preset-btn${selectedPreset === preset.key ? ' selected' : ''}`}
						onClick={() => {
							setSelectedPreset(preset.key)
							setCustomImageBaseUrl('')
						}}>
						<span className='image-url-picker__preset-label'>{preset.label}</span>
						{preset.url && <span className='image-url-picker__preset-url'>{preset.url}</span>}
					</button>
				))}
			</div>

			<div className='image-url-picker__custom'>
				<label className='image-url-picker__custom-label'>{t('admin.dataExport.imageUrlCustomLabel')}</label>
				<input
					type='url'
					className='image-url-picker__custom-input'
					placeholder={t('admin.dataExport.imageUrlCustomPlaceholder')}
					value={customImageBaseUrl}
					onChange={(e) => {
						setCustomImageBaseUrl(e.target.value)
						setSelectedPreset('')
					}}
				/>
			</div>

			{selectedPreset !== 'server' && effectiveImageBaseUrl && (
				<p className='image-url-picker__selected'>
					{t('admin.dataExport.imageUrlSelected')} <code>{effectiveImageBaseUrl}</code>
				</p>
			)}

			<button
				className='gdb-button gdb-button--primary image-url-picker__apply-btn'
				onClick={handleUpdateImageUrls}
				disabled={applying || (selectedPreset !== 'server' && !effectiveImageBaseUrl)}>
				{applying ? t('admin.dataExport.imageUrlApplying') : t('admin.dataExport.imageUrlApplyBtn')}
			</button>
		</div>
	)
}
