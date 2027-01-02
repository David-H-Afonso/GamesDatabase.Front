import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import type { Game } from '@/models/api/Game'
import { getCollectionPlaySessions } from '@/services/PlaySessionsService'
import { sessionDuration, sessionMonthKey } from '@/utils/playSessions'
import { GameArtwork } from './GameArtwork'
import { CollectionIcon } from './CollectionIcon'
import './PlaySessions.scss'

export const PlaySessionStatistics = ({
	year,
	month,
	setMonth,
	onOpen,
}: {
	year: number
	month: number
	setMonth: (year: number, month: number) => void
	onOpen: (game: Game) => void
}) => {
	const { t, i18n } = useTranslation()
	const language = i18n.resolvedLanguage ?? i18n.language
	const [limit, setLimit] = useState(12)
	const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
	const resource = useCollectionResource(`play-sessions:${year}:${month}:${zone}`, (signal) => getCollectionPlaySessions(year, month, zone, signal))
	const duration = (seconds: number) => sessionDuration(seconds, t, language)
	const date = new Date(year, month - 1, 1)
	const key = sessionMonthKey(date)
	const move = (offset: number) => {
		const next = new Date(year, month - 1 + offset, 1)
		setLimit(12)
		setMonth(next.getFullYear(), next.getMonth() + 1)
	}
	const data = resource.data
	const max = Math.max(1, ...(data?.days.map((day) => day.seconds) ?? []))
	const dayLabel = (day: string) => new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(`${day}T12:00:00`))
	return (
		<div className='gdb-play-sessions'>
			<div className='gdb-session-navigation'>
				<button
					className='gdb-icon-button'
					type='button'
					aria-label={t('entryflows.playSessions.previousMonth')}
					disabled={Boolean(data && (!data.firstMonth || key <= data.firstMonth))}
					onClick={() => move(-1)}>
					<CollectionIcon name='previous' />
				</button>
				<h2>{new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(date)}</h2>
				<button className='gdb-icon-button' type='button' aria-label={t('entryflows.playSessions.nextMonth')} disabled={key >= sessionMonthKey(new Date())} onClick={() => move(1)}>
					<CollectionIcon name='next' />
				</button>
			</div>
			<p className='gdb-hint'>{t('entryflows.playSessions.steamNote')}</p>
			{resource.error && (
				<p role='alert' className='gdb-error'>
					{t('gallery.common.loadError')}{' '}
					<button className='gdb-text-button' type='button' onClick={resource.refresh}>
						{t('gallery.common.retry')}
					</button>
				</p>
			)}
			{!data ? (
				!resource.error && <p role='status'>{t('gallery.common.loading')}</p>
			) : !data.firstMonth ? (
				<p>{t('entryflows.playSessions.empty')}</p>
			) : (
				<>
					<div className='gdb-period-metrics'>
						<div>
							<strong>{duration(data.totalSeconds)}</strong>
							<span>{t('entryflows.playSessions.timePlayed')}</span>
						</div>
						<div>
							<strong>{new Intl.NumberFormat(language).format(data.playedDays)}</strong>
							<span>{t('entryflows.playSessions.playedDays')}</span>
						</div>
						<div>
							<strong>{data.longest ? duration(data.longest.seconds) : '—'}</strong>
							<span>{t('entryflows.playSessions.longest')}</span>
							{data.longest && <small>{data.longest.gameName}</small>}
						</div>
					</div>
					{data.sessionCount === 0 ? <p>{t('entryflows.playSessions.emptyMonth')}</p> : null}
					<div className='gdb-session-chart' aria-hidden='true'>
						{data.days.map((day, index) => (
							<div key={day.day} title={`${dayLabel(day.day)}: ${duration(day.seconds)}`}>
								<i className={day.seconds ? undefined : 'is-empty'} style={{ height: `${(day.seconds / max) * 100}%` }} />
								<span>{index === 0 || (index + 1) % 5 === 0 ? index + 1 : ''}</span>
							</div>
						))}
					</div>
					{data.sessionCount > 0 && (
						<details className='gdb-session-days'>
							<summary>
								{t('entryflows.playSessions.chart')}
								<CollectionIcon name='down' />
							</summary>
							<ul>
								{data.days
									.filter((day) => day.seconds > 0)
									.map((day) => (
										<li key={day.day}>
											<span>{dayLabel(day.day)}</span>
											<b>{duration(day.seconds)}</b>
										</li>
									))}
							</ul>
						</details>
					)}
					{data.games.length > 0 && (
						<section>
							<h3>{t('entryflows.playSessions.monthGames')}</h3>
							<div className='gdb-period-game-grid'>
								{data.games.slice(0, limit).map((entry) => (
									<button type='button' className='gdb-period-game' key={entry.game.id} onClick={() => onOpen(entry.game)}>
										<span className='gdb-period-game__cover'>
											<GameArtwork game={entry.game} width={84} />
										</span>
										<span className='gdb-period-game__info'>
											<strong>{entry.game.name}</strong>
											<small>{t('entryflows.playSessions.sessionCount', { count: entry.sessions })}</small>
										</span>
										<strong>{duration(entry.seconds)}</strong>
									</button>
								))}
							</div>
							{data.games.length > limit && (
								<button type='button' className='gdb-button gdb-stats-more' onClick={() => setLimit((value) => value + 12)}>
									{t('gallery.labels.loadMore')}
								</button>
							)}
						</section>
					)}
				</>
			)}
		</div>
	)
}
