import { useTranslation } from 'react-i18next'
import type { DatabaseDuplicateGameDetails } from '@/services/DataExportService'
import { artworkImageUrl } from '@/utils/artworkImage'
import type { DatabaseDuplicateGroup } from './types'
import type { DataAnalysis } from './useDataAnalysis'
import { useDataFormat } from './useDataFormat'

const DuplicateGamePreview = ({ game }: { game: DatabaseDuplicateGameDetails }) => {
	const preview = game.hero || game.cover || game.logo
	return preview ? <img src={artworkImageUrl(preview) ?? preview} alt='' loading='lazy' /> : <span>{game.name.slice(0, 2).toUpperCase()}</span>
}

export const DuplicateGroupCard = ({ group, index, analysis }: { group: DatabaseDuplicateGroup; index: number; analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const { formatOptionalDate, formatMetric, formatPlaytime } = useDataFormat()
	const { expandedDuplicateGroups, dismissingDuplicateGroups, deletingGameIds, toggleDuplicateGroup, handleDismissDuplicateGroup, handleDeleteDuplicateGame } = analysis
	const groupKey = analysis.getDuplicateGroupKey(group) || `group-${index}`
	const expanded = expandedDuplicateGroups.includes(groupKey)
	const matchLabel = group.matchType === 'fuzzy' ? t('admin.dataExport.matchSimilar', { confidence: group.confidence ?? 0 }) : t('admin.dataExport.matchExact')
	const dismissing = dismissingDuplicateGroups.includes(groupKey)

	return (
		<div className='duplicate-group-card'>
			<button className='duplicate-group-card__header' type='button' onClick={() => toggleDuplicateGroup(groupKey)}>
				<span className='duplicate-group-card__title'>{group.games.map((game) => game.name).join(' / ')}</span>
				<span className='duplicate-group-card__meta'>
					{matchLabel} · {t('admin.dataExport.gamesCountLabel', { count: group.games.length })} · {expanded ? t('admin.dataExport.hideDetails') : t('admin.dataExport.showDetails')}
				</span>
			</button>
			{expanded && (
				<div className='duplicate-group-card__body'>
					<div className='duplicate-group-card__actions'>
						<p className='duplicate-group-card__reason'>{t(group.matchType === 'fuzzy' ? 'admin.dataExport.reasonSimilar' : 'admin.dataExport.reasonExact')}</p>
						<button className='gdb-button' onClick={() => handleDismissDuplicateGroup(group)} disabled={dismissing}>
							{dismissing ? t('admin.dataExport.dismissing') : t('admin.dataExport.dismissFalsePositive')}
						</button>
					</div>
					<div className='duplicate-game-grid'>
						{group.games.map((game) => (
							<article key={game.id} className='duplicate-game-card'>
								<div className='duplicate-game-card__media'>
									<DuplicateGamePreview game={game} />
								</div>
								<div className='duplicate-game-card__content'>
									<div className='duplicate-game-card__top'>
										<div>
											<strong>{game.name}</strong>
											<span>#{game.id}</span>
										</div>
										<button className='gdb-button de-danger' onClick={() => handleDeleteDuplicateGame(game)} disabled={deletingGameIds.includes(game.id)}>
											{deletingGameIds.includes(game.id) ? t('admin.dataExport.deleting') : t('admin.dataExport.deleteThisGame')}
										</button>
									</div>
									<div className='duplicate-game-card__chips'>
										<span>{game.statusName || t('admin.dataExport.noStatus')}</span>
										<span>{game.platformName || t('admin.dataExport.noPlatform')}</span>
										<span>{game.playedStatusName || t('admin.dataExport.noPlayedStatus')}</span>
									</div>
									<dl className='duplicate-game-card__details'>
										<div>
											<dt>{t('admin.dataExport.field.released')}</dt>
											<dd>{formatOptionalDate(game.released)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.started')}</dt>
											<dd>{formatOptionalDate(game.started)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.finished')}</dt>
											<dd>{formatOptionalDate(game.finished)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.grade')}</dt>
											<dd>{formatMetric(game.grade, '%')}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.critic')}</dt>
											<dd>{formatMetric(game.critic, '%')}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.score')}</dt>
											<dd>{formatMetric(game.score)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.story')}</dt>
											<dd>{formatMetric(game.story, 'h')}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.completion')}</dt>
											<dd>{formatMetric(game.completion, 'h')}</dd>
										</div>
										<div>
											<dt>Steam</dt>
											<dd>{game.steamAppId ? `App ${game.steamAppId}` : t('admin.dataExport.noApp')}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.field.playtime')}</dt>
											<dd>{formatPlaytime(game.steamPlaytimeForever)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.detailCreated')}</dt>
											<dd>{formatOptionalDate(game.createdAt)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.detailUpdated')}</dt>
											<dd>{formatOptionalDate(game.updatedAt)}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.detailFolder')}</dt>
											<dd title={game.folderPath || undefined}>
												{game.folderName || t('admin.dataExport.noFolder')}
												{game.filesystemChecked ? (game.folderExists ? ' ✅' : ' ❌') : ''}
											</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.detailExported')}</dt>
											<dd>{game.isExported ? formatOptionalDate(game.lastExportedAt) : t('admin.dataExport.notExported')}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.detailExportImages')}</dt>
											<dd>{(['logo', 'hero', 'cover'] as const).map((role) => `${t(`admin.dataExport.field.${role}`)} ${game[`${role}Downloaded`] ? '✓' : '✗'}`).join(' · ')}</dd>
										</div>
										<div>
											<dt>{t('admin.dataExport.detailUnexportedChanges')}</dt>
											<dd>{game.modifiedSinceExport ? t('common.yes') : t('common.no')}</dd>
										</div>
									</dl>
								</div>
							</article>
						))}
					</div>
				</div>
			)}
		</div>
	)
}
