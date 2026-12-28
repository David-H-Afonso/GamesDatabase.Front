import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import OptimizedImage from '@/components/elements/OptimizedImage/OptimizedImage'
import type { FolderReview, ReviewedFolder } from '@/services/DataExportService'
import { folderKey, isOnlyCopy, type DataAnalysis } from './useDataAnalysis'
import { useDataFormat } from './useDataFormat'

const Folder = ({ review, folder, analysis }: { review: FolderReview; folder: ReviewedFolder; analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const { formatOptionalDate, formatBytes } = useDataFormat()
	const key = folderKey(review.entityType, folder.folderName)
	const busy = analysis.busyFolders.includes(key)
	const use = folder.savesHere ? 'current' : folder.showsImages ? 'shown' : 'unused'

	return (
		<article className={`de-folder is-${use}`} aria-label={folder.folderName}>
			<div className='de-folder__images'>
				{folder.images.length === 0 && <span>{t('admin.dataExport.review.noImages')}</span>}
				{folder.images.map((image) => (
					<figure key={image.type} className={`is-${image.type}`}>
						<OptimizedImage src={image.url} alt={t(`admin.dataExport.field.${image.type}`)} width={image.type === 'cover' ? 120 : 240} imageUnavailableText='' />
					</figure>
				))}
			</div>
			<div className='de-folder__text'>
				{use === 'unused' ? (
					<label className='de-folder__name'>
						<input type='checkbox' checked={analysis.selectedFolders.includes(key)} onChange={() => analysis.toggleFolder(key)} />
						<strong>{folder.folderName}</strong>
					</label>
				) : (
					<strong className='de-folder__name'>{folder.folderName}</strong>
				)}
				<p className='de-folder__use'>{t(`admin.dataExport.review.use.${use === 'unused' && isOnlyCopy(review) ? 'only' : use}`)}</p>
				<p>
					{t('admin.dataExport.filesCount', { count: folder.fileCount })}, {formatBytes(folder.sizeBytes)}
					{folder.modifiedAt && `, ${t('admin.dataExport.review.saved', { date: formatOptionalDate(folder.modifiedAt) })}`}
				</p>
				{folder.savedName && folder.savedName !== review.name && <p>{t('admin.dataExport.review.savedAs', { name: folder.savedName })}</p>}
			</div>
			{use === 'unused' && (
				<div className='de-folder__actions'>
					{review.ownerId != null && folder.images.length > 0 && (
						<button type='button' className='gdb-button' onClick={() => void analysis.useFolderImages(review, folder.folderName)} disabled={busy}>
							{t('admin.dataExport.review.useImages')}
						</button>
					)}
					<button type='button' className='gdb-button de-danger' onClick={() => void analysis.deleteFolder(review.entityType, folder.folderName)} disabled={busy}>
						{t(busy ? 'admin.dataExport.review.working' : 'admin.dataExport.deleteFolder')}
					</button>
				</div>
			)}
		</article>
	)
}

/** The folders of one game or playlist next to each other, saying which one is in use. */
export const FolderReviewCard = ({ review, analysis }: { review: FolderReview; analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const owner = review.entityType === 'Playlist' ? 'playlist' : 'game'
	return (
		<div className={`de-review__item ${review.folders.length > 1 ? 'is-wide' : ''}`}>
			<h4>
				{review.ownerId == null ? review.name : <Link to={`/${owner}s/${review.ownerId}`}>{review.name}</Link>}
				<small>{review.ownerId == null ? t(`admin.dataExport.review.noOwner.${owner}`) : t(`admin.dataExport.review.owner.${owner}`, { count: review.folders.length })}</small>
			</h4>
			<div className='de-folders'>
				{review.folders.map((folder) => (
					<Folder key={folder.folderName} review={review} folder={folder} analysis={analysis} />
				))}
			</div>
		</div>
	)
}
