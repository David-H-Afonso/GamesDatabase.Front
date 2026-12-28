import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import OptimizedImage from '@/components/elements/OptimizedImage/OptimizedImage'
import type { DatabaseDuplicateGameDetails } from '@/services/DataExportService'
import type { DatabaseDuplicateGroup } from './types'
import type { DataAnalysis } from './useDataAnalysis'
import { useDataFormat } from './useDataFormat'

type Row = { label: string; value: (game: DatabaseDuplicateGameDetails) => string }

/** What only the owner could have written: losing it is what makes a deletion regrettable. */
const ownData = (game: DatabaseDuplicateGameDetails) =>
	[game.started, game.finished, game.grade, game.score, game.playedStatusName, game.steamPlaytimeForever, game.steamAppId].filter(
		(value) => value !== null && value !== undefined && value !== '' && value !== 0
	).length

export const DuplicateGroupCard = ({ group, analysis }: { group: DatabaseDuplicateGroup; analysis: DataAnalysis }) => {
	const { t } = useTranslation()
	const { formatOptionalDate, formatMetric, formatPlaytime } = useDataFormat()
	const { dismissingDuplicateGroups, deletingGameIds, dismissDuplicateGroup, deleteDuplicateGame } = analysis
	const dismissing = dismissingDuplicateGroups.includes(analysis.getDuplicateGroupKey(group))
	const field = (name: string) => t(`admin.dataExport.field.${name}`)
	const rows: Row[] = [
		{ label: field('status'), value: (game) => game.statusName || t('admin.dataExport.noStatus') },
		{ label: field('platform'), value: (game) => game.platformName || t('admin.dataExport.noPlatform') },
		{ label: field('playedStatus'), value: (game) => game.playedStatusName || t('admin.dataExport.noPlayedStatus') },
		{ label: field('started'), value: (game) => formatOptionalDate(game.started) },
		{ label: field('finished'), value: (game) => formatOptionalDate(game.finished) },
		{ label: field('grade'), value: (game) => formatMetric(game.grade) },
		{ label: field('playtime'), value: (game) => formatPlaytime(game.steamPlaytimeForever) },
		{ label: field('released'), value: (game) => formatOptionalDate(game.released) },
		{ label: field('critic'), value: (game) => formatMetric(game.critic) },
		{ label: field('score'), value: (game) => formatMetric(game.score) },
		{ label: field('story'), value: (game) => formatMetric(game.story, ' h') },
		{ label: field('completion'), value: (game) => formatMetric(game.completion, ' h') },
		{ label: 'Steam', value: (game) => (game.steamAppId ? String(game.steamAppId) : t('admin.dataExport.noApp')) },
		{ label: t('admin.dataExport.detailCreated'), value: (game) => formatOptionalDate(game.createdAt) },
		{ label: t('admin.dataExport.detailUpdated'), value: (game) => formatOptionalDate(game.updatedAt) },
	]
	const differs = (row: Row) => new Set(group.games.map(row.value)).size > 1
	const different = rows.filter(differs)
	const same = rows.filter((row) => !differs(row))
	const richest = Math.max(...group.games.map(ownData))
	const oneIsRichest = group.games.filter((game) => ownData(game) === richest).length === 1

	return (
		<div className='de-review__item'>
			<div className='de-review__head'>
				<h4>
					{group.games[0].name}
					<small>{group.matchType === 'fuzzy' ? t('admin.dataExport.reasonSimilar') : t('admin.dataExport.reasonExact')}</small>
				</h4>
				<button type='button' className='gdb-text-button' onClick={() => void dismissDuplicateGroup(group)} disabled={dismissing}>
					{dismissing ? t('admin.dataExport.dismissing') : t('admin.dataExport.dismissFalsePositive')}
				</button>
			</div>
			<div className='de-folders'>
				{group.games.map((game) => {
					const picture = game.hero || game.cover || game.logo
					const deleting = deletingGameIds.includes(game.id)
					return (
						<article key={game.id} className='de-folder' aria-label={`${game.name} #${game.id}`}>
							<div className='de-folder__images'>
								{picture ? (
									<figure className='is-hero'>
										<OptimizedImage src={picture} alt='' width={360} imageUnavailableText='' />
									</figure>
								) : (
									<span>{t('admin.dataExport.review.noImages')}</span>
								)}
							</div>
							<div className='de-folder__text'>
								<Link className='de-folder__name' to={`/games/${game.id}`}>
									<strong>{game.name}</strong>
								</Link>
								{oneIsRichest && ownData(game) === richest && <p className='de-folder__use'>{t('admin.dataExport.review.richest')}</p>}
								<dl>
									{different.map((row) => (
										<div key={row.label}>
											<dt>{row.label}</dt>
											<dd>{row.value(game)}</dd>
										</div>
									))}
								</dl>
							</div>
							<div className='de-folder__actions'>
								<button type='button' className='gdb-button de-danger' onClick={() => void deleteDuplicateGame(game)} disabled={deleting}>
									{deleting ? t('admin.dataExport.deleting') : t('admin.dataExport.deleteThisGame')}
								</button>
							</div>
						</article>
					)
				})}
			</div>
			{same.length > 0 && (
				<details>
					<summary>{t('admin.dataExport.review.sameData')}</summary>
					<dl>
						{same.map((row) => (
							<div key={row.label}>
								<dt>{row.label}</dt>
								<dd>{row.value(group.games[0])}</dd>
							</div>
						))}
					</dl>
				</details>
			)}
		</div>
	)
}
