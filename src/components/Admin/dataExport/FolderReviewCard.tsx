import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import OptimizedImage from '@/components/elements/OptimizedImage/OptimizedImage'
import type { FolderReview, ReviewedFolder, ReviewedImage } from '@/services/DataExportService'
import { folderKey, REPEATED, type DataAnalysis } from './useDataAnalysis'
import { useDataFormat } from './useDataFormat'

const pathOf = ({ entityType, ownerId }: FolderReview) => `/${entityType === 'Playlist' ? 'playlists' : 'games'}/${ownerId}`

const Pictures = ({ title, types, images }: { title?: string; types: ReviewedImage['type'][]; images: ReviewedImage[] }) => {
	const { t } = useTranslation()
	return (
		<section className='de-compare__side'>
			{title && <h5>{title}</h5>}
			<div className='de-folder__images'>
				{types.map((type) => {
					const image = images.find((item) => item.type === type)
					const name = t(`admin.dataExport.field.${type}`)
					return (
						<figure key={type} className={`is-${type}`}>
							{image ? (
								<OptimizedImage src={image.url} alt={name} width={type === 'cover' ? 120 : 240} imageUnavailableText='' />
							) : (
								<span>{t('admin.dataExport.review.noImages')}</span>
							)}
						</figure>
					)
				})}
			</div>
		</section>
	)
}

const Notice = ({ analysis, name }: { analysis: DataAnalysis; name: string }) => {
	const notice = analysis.folderNotices[name]
	return notice ? (
		<p role='status' className={`de-folder__notice ${notice.failed ? 'is-failed' : ''}`}>
			{notice.text}
		</p>
	) : null
}

/** Folders with nothing of their own: one button deletes them all. */
export const RepeatedFolders = ({ analysis }: { analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const repeated = analysis.folderReviews.flatMap((review) => review.folders.filter((folder) => folder.repeated).map((folder) => ({ review, folder })))
	if (repeated.length === 0) return <Notice analysis={analysis} name={REPEATED} />
	return (
		<div className='de-review__item'>
			<div className='de-review__head'>
				<h4>
					{t('admin.dataExport.review.repeatedTitle', { count: repeated.length })}
					<small>{t('admin.dataExport.review.repeatedText')}</small>
				</h4>
				<button type='button' className='gdb-button de-danger' onClick={() => void analysis.deleteRepeated()} disabled={analysis.busyFolders.length > 0}>
					{t(analysis.busyFolders.length > 0 ? 'admin.dataExport.review.working' : 'admin.dataExport.review.deleteRepeated', { count: repeated.length })}
				</button>
			</div>
			<Notice analysis={analysis} name={REPEATED} />
			<ul className='de-repeated'>
				{repeated.map(({ review, folder }) => (
					<li key={folderKey(review.entityType, folder.folderName)}>
						{review.ownerId == null ? review.name : <Link to={pathOf(review)}>{review.name}</Link>}
						<small>{folder.folderName}</small>
					</li>
				))}
			</ul>
		</div>
	)
}

/** One folder that has something different: the pictures of now next to the ones it keeps. */
export const FolderReviewCard = ({ review, folder, analysis }: { review: FolderReview; folder: ReviewedFolder; analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const { formatOptionalDate, formatBytes } = useDataFormat()
	const key = folderKey(review.entityType, folder.folderName)
	const busy = analysis.busyFolders.length > 0
	const owned = review.ownerId != null
	const different = folder.images.filter((image) => !image.same).map((image) => image.type)
	const earlierName = folder.savedName && folder.savedName !== review.name ? folder.savedName : null

	return (
		<article className='de-review__item' aria-label={folder.folderName}>
			<h4>
				{owned ? <Link to={pathOf(review)}>{review.name}</Link> : review.name}
				<small>
					{owned
						? t(earlierName ? 'admin.dataExport.review.renamed' : 'admin.dataExport.review.earlier', { name: earlierName })
						: t(`admin.dataExport.review.gone.${review.entityType === 'Playlist' ? 'playlist' : 'game'}`)}
				</small>
			</h4>
			{!owned && folder.images.length > 0 && <Pictures types={folder.images.map((image) => image.type)} images={folder.images} />}
			{owned && different.length > 0 && (
				<div className='de-compare'>
					<Pictures title={t('admin.dataExport.review.now')} types={different} images={review.current} />
					<Pictures title={t('admin.dataExport.review.before')} types={different} images={folder.images} />
				</div>
			)}
			{owned && different.length === 0 && <p>{t('admin.dataExport.review.otherFiles')}</p>}
			{owned && different.length > 0 && !folder.canUse && <p>{t('admin.dataExport.review.copyFirst')}</p>}
			<Notice analysis={analysis} name={key} />
			<div className='de-folder__actions'>
				<button type='button' className={`gdb-button ${owned ? '' : 'de-danger'}`} onClick={() => void analysis.deleteFolder(review, folder)} disabled={busy}>
					{t(analysis.busyFolders.includes(key) ? 'admin.dataExport.review.working' : owned ? 'admin.dataExport.review.keepNow' : 'admin.dataExport.deleteFolder')}
				</button>
				{owned && different.length > 0 && folder.canUse && (
					<button type='button' className='gdb-button' onClick={() => void analysis.useFolderImages(review, folder.folderName)} disabled={busy}>
						{t('admin.dataExport.review.useBefore')}
					</button>
				)}
				<small>
					{folder.folderName}, {formatBytes(folder.sizeBytes)}
					{folder.modifiedAt && `, ${formatOptionalDate(folder.modifiedAt)}`}
				</small>
			</div>
		</article>
	)
}
