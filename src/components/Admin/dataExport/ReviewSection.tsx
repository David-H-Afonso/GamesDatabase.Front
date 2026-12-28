import { useTranslation } from 'react-i18next'
import type { DataAnalysis } from './useDataAnalysis'
import { ActionRow } from './ActionRow'
import { DuplicateGroupCard } from './DuplicateGroupCard'
import { FolderReviewCard } from './FolderReviewCard'

// A library that was never synced lists every game; the count above still says how many.
const MISSING_FOLDERS_SHOWN = 100

/** One review for everything that may be left over: games entered twice and image folders nobody uses. */
export const ReviewSection = ({ analysis }: { analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const { result, reviewing, unusedFolders, safeFolders, selectedFolders, busyFolders, review, selectFolders, deleteSelectedFolders } = analysis
	const groups = result?.databaseDuplicates?.duplicateGroups ?? []
	const folders = result?.folderReviews ?? []
	const missing = result?.missingGameFolders ?? []
	const allSelected = safeFolders.length > 0 && safeFolders.every((key) => selectedFolders.includes(key))

	return (
		<section className='de-section'>
			<h2>{t('admin.dataExport.review.title')}</h2>
			<div className='de-rows'>
				<ActionRow title={t('admin.dataExport.review.rowTitle')} text={t('admin.dataExport.review.rowText')}>
					<button type='button' className='gdb-button' onClick={() => void review()} disabled={reviewing}>
						{reviewing ? t('admin.dataExport.review.running') : t(result ? 'admin.dataExport.review.again' : 'admin.dataExport.review.run')}
					</button>
				</ActionRow>
			</div>

			{result && (
				<div className='de-review'>
					<section aria-labelledby='de-review-games'>
						<h3 id='de-review-games'>{t('admin.dataExport.dbDuplicatesTitle')}</h3>
						<p className='de-review__note' role='status'>
							{groups.length > 0
								? t('admin.dataExport.review.gamesFound', { count: groups.length })
								: t('admin.dataExport.review.gamesNone', { count: result.totalGamesInDatabase })}
						</p>
						{groups.map((group) => (
							<DuplicateGroupCard key={analysis.getDuplicateGroupKey(group)} group={group} analysis={analysis} />
						))}
					</section>

					{result.storageAvailable !== false && (
						<section aria-labelledby='de-review-folders'>
							<div className='de-review__head'>
								<div>
									<h3 id='de-review-folders'>{t('admin.dataExport.review.foldersTitle')}</h3>
									<p className='de-review__note' role='status'>
										{unusedFolders.length > 0
											? t('admin.dataExport.review.foldersFound', { count: unusedFolders.length })
											: t('admin.dataExport.review.foldersNone', { count: result.totalFoldersInFilesystem })}
									</p>
								</div>
								{unusedFolders.length > 1 && (
									<div className='de-review__tools'>
										<button type='button' className='gdb-text-button' onClick={() => selectFolders(allSelected ? [] : safeFolders)}>
											{t(allSelected ? 'admin.dataExport.review.selectNone' : 'admin.dataExport.review.selectAll')}
										</button>
										<button
											type='button'
											className='gdb-button de-danger'
											onClick={() => void deleteSelectedFolders()}
											disabled={selectedFolders.length === 0 || busyFolders.length > 0}>
											{t('admin.dataExport.deleteSelectedFolders', { count: selectedFolders.length })}
										</button>
									</div>
								)}
							</div>
							<div className='de-review__list'>
								{folders.map((item) => (
									<FolderReviewCard key={`${item.entityType}:${item.ownerId ?? item.folders[0].folderName}`} review={item} analysis={analysis} />
								))}
							</div>
							{missing.length > 0 && (
								<details className='de-review__missing'>
									<summary>{t('admin.dataExport.missingFoldersTitle', { count: missing.length })}</summary>
									<p className='de-review__note'>{t('admin.dataExport.missingFoldersNote')}</p>
									<ul>
										{missing.slice(0, MISSING_FOLDERS_SHOWN).map((game) => (
											<li key={game.gameId}>{game.gameName}</li>
										))}
									</ul>
									{missing.length > MISSING_FOLDERS_SHOWN && (
										<p className='de-review__note'>{t('admin.dataExport.missingFoldersMore', { count: missing.length - MISSING_FOLDERS_SHOWN })}</p>
									)}
								</details>
							)}
						</section>
					)}
				</div>
			)}
		</section>
	)
}
