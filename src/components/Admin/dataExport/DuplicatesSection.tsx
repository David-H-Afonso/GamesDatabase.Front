import { useTranslation } from 'react-i18next'
import type { DataAnalysis } from './useDataAnalysis'
import { ActionRow } from './ActionRow'
import { DuplicateGroupCard } from './DuplicateGroupCard'

export const DuplicatesSection = ({ analysis }: { analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const { dbDuplicatesResult, analyzingDbDuplicates, handleAnalyzeDatabaseDuplicates } = analysis

	return (
		<section className='de-section'>
			<h2>{t('admin.dataExport.dbDuplicatesTitle')}</h2>
			<div className='de-rows'>
				<ActionRow title={t('admin.dataExport.duplicatesRowTitle')} text={t('admin.dataExport.findDuplicatesHelp')}>
					<button type='button' className='gdb-button' onClick={handleAnalyzeDatabaseDuplicates} disabled={analyzingDbDuplicates}>
						{analyzingDbDuplicates ? t('common.analyzing') : t('admin.dataExport.findDuplicates')}
					</button>
				</ActionRow>
			</div>

			{dbDuplicatesResult && (
				<div className='analysis-results'>
					<div className='analysis-summary'>
						<h3>{t('admin.dataExport.summary')}</h3>
						<div className='summary-grid'>
							<div className='summary-item'>
								<span className='summary-label'>{t('admin.dataExport.gamesInDb')}:</span>
								<span className='summary-value'>{dbDuplicatesResult.totalGamesInDatabase}</span>
							</div>
							<div className='summary-item'>
								<span className='summary-label'>{t('admin.dataExport.duplicateGroups')}:</span>
								<span className={`summary-value ${dbDuplicatesResult.duplicateGroups.length > 0 ? 'warning' : 'success'}`}>{dbDuplicatesResult.duplicateGroups.length}</span>
							</div>
						</div>
					</div>

					{dbDuplicatesResult.duplicateGroups.length > 0 && (
						<div className='duplicates-section'>
							<h3>{t('admin.dataExport.duplicatesFound', { count: dbDuplicatesResult.duplicateGroups.length })}</h3>
							{dbDuplicatesResult.duplicateGroups.map((group, index) => (
								<DuplicateGroupCard key={analysis.getDuplicateGroupKey(group) || index} group={group} index={index} analysis={analysis} />
							))}
						</div>
					)}

					{dbDuplicatesResult.duplicateGroups.length === 0 && (
						<div className='analysis-success'>
							<h3>{t('admin.dataExport.noDuplicates')}</h3>
							<p>{t('admin.dataExport.noDuplicatesDesc')}</p>
						</div>
					)}
				</div>
			)}
		</section>
	)
}
