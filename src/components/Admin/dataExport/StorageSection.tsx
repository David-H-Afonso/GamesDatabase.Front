import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { clearImageCache } from '@/services/DataExportService'
import type { ShowMessage } from './types'
import type { DataAnalysis } from './useDataAnalysis'
import { useDataFormat } from './useDataFormat'
import { DuplicateGroupCard } from './DuplicateGroupCard'
import { ImageUrlPicker } from './ImageUrlPicker'

// A library that was never synced lists every game; the count above still says how many.
const MISSING_FOLDERS_SHOWN = 100

/** What is on the network storage: folder analysis, image addresses and the proxy cache. */
export const StorageSection = ({ analysis, showMessage }: { analysis: DataAnalysis; showMessage: ShowMessage }) => {
	const { t } = useTranslation()
	const { formatOptionalDate, formatBytes } = useDataFormat()
	const [clearingCache, setClearingCache] = useState(false)
	const [showImageUrlPicker, setShowImageUrlPicker] = useState(false)
	const [applyingImageUrls, setApplyingImageUrls] = useState(false)
	const {
		analysisResult,
		analyzingFolders,
		selectedOrphanFolders,
		deletingFolders,
		handleAnalyzeFolders,
		toggleOrphanSelection,
		handleDeleteOrphanFolder,
		handleDeleteSelectedOrphanFolders,
	} = analysis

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
			<header className='de-head'>
				<h2>{t('admin.dataExport.folderAnalysisTitle')}</h2>
				<p>{t('admin.dataExport.folderAnalysisDesc')}</p>
			</header>
			<div className='de-rows'>
				<div className='de-row'>
					<div>
						<h3>{t('admin.dataExport.analyzeRowTitle')}</h3>
						<p>{t('admin.dataExport.analyzeFoldersHelp')}</p>
					</div>
					<button type='button' className='gdb-button' onClick={handleAnalyzeFolders} disabled={analyzingFolders}>
						{analyzingFolders ? t('common.analyzing') : t('admin.dataExport.analyzeFolders')}
					</button>
				</div>
				<div className='de-row'>
					<div>
						<h3>{t('admin.dataExport.urlsRowTitle')}</h3>
						<p>{t('admin.dataExport.imageUrlPickerDesc')}</p>
					</div>
					<button type='button' className='gdb-button' aria-expanded={showImageUrlPicker} onClick={() => setShowImageUrlPicker((v) => !v)} disabled={applyingImageUrls}>
						{t('admin.dataExport.updateImageUrls')}
					</button>
				</div>

				{showImageUrlPicker && <ImageUrlPicker showMessage={showMessage} onBusy={setApplyingImageUrls} onDone={() => setShowImageUrlPicker(false)} />}

				<div className='de-row'>
					<div>
						<h3>{t('admin.dataExport.cacheRowTitle')}</h3>
						<p>{t('admin.dataExport.clearImageCacheHelp')}</p>
					</div>
					<button type='button' className='gdb-button de-danger' onClick={handleClearImageCache} disabled={clearingCache}>
						{clearingCache ? t('common.clearing') : t('admin.dataExport.clearImageCache')}
					</button>
				</div>
			</div>

			{analysisResult && (
				<div className='analysis-results'>
					<div className='analysis-summary'>
						<h3>{t('admin.dataExport.summary')}</h3>
						<div className='summary-grid'>
							<div className='summary-item'>
								<span className='summary-label'>{t('admin.dataExport.gamesInDb')}:</span>
								<span className='summary-value'>{analysisResult.totalGamesInDatabase}</span>
							</div>
							<div className='summary-item'>
								<span className='summary-label'>{t('admin.dataExport.foldersOnDisk')}:</span>
								<span className='summary-value'>{analysisResult.totalFoldersInFilesystem}</span>
							</div>
							<div className='summary-item'>
								<span className='summary-label'>{t('admin.dataExport.difference')}:</span>
								<span className={`summary-value ${analysisResult.difference > 0 ? 'warning' : analysisResult.difference < 0 ? 'error' : 'success'}`}>
									{analysisResult.difference > 0 && '+'}
									{analysisResult.difference}
								</span>
							</div>
						</div>
					</div>

					{analysisResult.potentialDuplicates.length > 0 && (
						<div className='duplicates-section'>
							<h3>{t('admin.dataExport.potentialDuplicates', { count: analysisResult.potentialDuplicates.length })}</h3>
							{analysisResult.potentialDuplicates.map((dup, idx) => (
								<div key={idx} className='duplicate-item'>
									<div className='duplicate-header'>
										<strong>{dup.gameName}</strong>
										<span className='duplicate-reason'>{t('admin.dataExport.reasonSameWords')}</span>
									</div>
									<ul className='folder-list'>
										{dup.folderNames.map((folder, fIdx) => (
											<li key={fIdx}>
												<code>{folder}</code>
											</li>
										))}
									</ul>
								</div>
							))}
						</div>
					)}

					{analysisResult.orphanFolders.length > 0 && (
						<div className='orphans-section'>
							<div className='section-toolbar'>
								<div>
									<h3>{t('admin.dataExport.orphanFolders', { count: analysisResult.orphanFolders.length })}</h3>
									<p className='section-note'>{t('admin.dataExport.orphanFoldersNote')}</p>
								</div>
								<button className='gdb-button de-danger' onClick={handleDeleteSelectedOrphanFolders} disabled={selectedOrphanFolders.length === 0 || deletingFolders.length > 0}>
									{t('admin.dataExport.deleteSelectedFolders', { count: selectedOrphanFolders.length })}
								</button>
							</div>
							<ul className='orphan-folder-list'>
								{analysisResult.orphanFolders.map((orphan, idx) => (
									<li key={idx} className={selectedOrphanFolders.includes(orphan.folderName) ? 'selected' : ''}>
										<label className='orphan-folder-list__info'>
											<input type='checkbox' checked={selectedOrphanFolders.includes(orphan.folderName)} onChange={() => toggleOrphanSelection(orphan.folderName)} />
											<span>
												<strong>{orphan.folderName}</strong>
												<code>{orphan.fullPath}</code>
												<small className='orphan-folder-list__reason'>{t('admin.dataExport.reasonOrphan')}</small>
												<small className='orphan-folder-list__meta'>
													<span>{formatBytes(orphan.sizeBytes)}</span>
													{typeof orphan.fileCount === 'number' && <span>{t('admin.dataExport.filesCount', { count: orphan.fileCount })}</span>}
													<span>{t('admin.dataExport.orphanCreated', { date: formatOptionalDate(orphan.createdAt) })}</span>
													<span>{t('admin.dataExport.orphanModified', { date: formatOptionalDate(orphan.modifiedAt) })}</span>
												</small>
											</span>
										</label>
										<button className='gdb-button de-danger' onClick={() => handleDeleteOrphanFolder(orphan.folderName)} disabled={deletingFolders.includes(orphan.folderName)}>
											{deletingFolders.includes(orphan.folderName) ? t('admin.dataExport.deleting') : t('admin.dataExport.deleteFolder')}
										</button>
									</li>
								))}
							</ul>
						</div>
					)}

					{(analysisResult.missingGameFolders?.length ?? 0) > 0 && (
						<div className='missing-folders-section'>
							<h3>{t('admin.dataExport.missingFoldersTitle', { count: analysisResult.missingGameFolders.length })}</h3>
							<p className='section-note'>{t('admin.dataExport.missingFoldersNote')}</p>
							<ul className='missing-folder-list'>
								{analysisResult.missingGameFolders.slice(0, MISSING_FOLDERS_SHOWN).map((missing) => (
									<li key={missing.gameId}>
										<div>
											<strong>
												#{missing.gameId} {missing.gameName}
											</strong>
											<span>{t('admin.dataExport.expectedFolder', { name: missing.expectedFolderName })}</span>
											<code>{missing.expectedFullPath}</code>
										</div>
									</li>
								))}
							</ul>
							{analysisResult.missingGameFolders.length > MISSING_FOLDERS_SHOWN && (
								<p className='section-note'>{t('admin.dataExport.missingFoldersMore', { count: analysisResult.missingGameFolders.length - MISSING_FOLDERS_SHOWN })}</p>
							)}
						</div>
					)}

					{((analysisResult.playlistPotentialDuplicates?.length ?? 0) > 0 || (analysisResult.playlistOrphanFolders?.length ?? 0) > 0) && (
						<div className='playlists-analysis-section'>
							<h3>{t('admin.dataExport.playlistsStorageTitle')}</h3>
							<p className='section-note'>{t('admin.dataExport.playlistsStorageNote')}</p>
							{(analysisResult.playlistPotentialDuplicates?.length ?? 0) > 0 && (
								<div className='duplicates-section'>
									<h4>{t('admin.dataExport.playlistPotentialDuplicates', { count: analysisResult.playlistPotentialDuplicates!.length })}</h4>
									{analysisResult.playlistPotentialDuplicates!.map((dup, index) => (
										<div key={index} className='duplicate-item'>
											<strong>{dup.gameName}</strong>
											<ul className='folder-list'>
												{dup.folderNames.map((folder) => (
													<li key={folder}>
														<code>{folder}</code>
													</li>
												))}
											</ul>
										</div>
									))}
								</div>
							)}
							{(analysisResult.playlistOrphanFolders?.length ?? 0) > 0 && (
								<div className='orphans-section'>
									<h4>{t('admin.dataExport.playlistOrphanFolders', { count: analysisResult.playlistOrphanFolders!.length })}</h4>
									<ul className='orphan-folder-list'>
										{analysisResult.playlistOrphanFolders!.map((orphan) => (
											<li key={orphan.folderName}>
												<label className='orphan-folder-list__info'>
													<span>
														<strong>{orphan.folderName}</strong>
														<code>{orphan.fullPath}</code>
													</span>
												</label>
												<button className='gdb-button de-danger' onClick={() => void handleDeleteOrphanFolder(orphan.folderName, 'Playlist')}>
													{t('admin.dataExport.deleteFolder')}
												</button>
											</li>
										))}
									</ul>
								</div>
							)}
						</div>
					)}

					{(analysisResult.databaseDuplicates?.duplicateGroups.length ?? 0) > 0 && (
						<div className='duplicates-section'>
							<h3>{t('admin.dataExport.dbDuplicates', { count: analysisResult.databaseDuplicates!.duplicateGroups.length })}</h3>
							{analysisResult.databaseDuplicates!.duplicateGroups.map((group, index) => (
								<DuplicateGroupCard key={analysis.getDuplicateGroupKey(group) || index} group={group} index={index} analysis={analysis} />
							))}
						</div>
					)}

					{analysisResult.potentialDuplicates.length === 0 &&
						analysisResult.orphanFolders.length === 0 &&
						(analysisResult.playlistPotentialDuplicates?.length ?? 0) === 0 &&
						(analysisResult.playlistOrphanFolders?.length ?? 0) === 0 &&
						(analysisResult.missingGameFolders?.length ?? 0) === 0 &&
						analysisResult.difference === 0 &&
						(analysisResult.databaseDuplicates?.duplicateGroups.length ?? 0) === 0 && (
							<div className='analysis-success'>
								<h3>{t('admin.dataExport.allCorrect')}</h3>
								<p>{t('admin.dataExport.allCorrectDesc')}</p>
							</div>
						)}
				</div>
			)}
		</section>
	)
}
