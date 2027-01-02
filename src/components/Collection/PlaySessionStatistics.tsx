import { useEffect, useRef, useState } from 'react'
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
	const [limit, setLimit] = useState(8)
	const [selected, setSelected] = useState<string | null>(null)
	const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
	const resource = useCollectionResource(`play-sessions:${year}:${month}:${zone}`, (signal) => getCollectionPlaySessions(year, month, zone, signal))
	const duration = (seconds: number) => sessionDuration(seconds, t, language)
	const date = new Date(year, month - 1, 1)
	const key = sessionMonthKey(date)
	const move = (offset: number) => {
		const next = new Date(year, month - 1 + offset, 1)
		setLimit(8)
		setSelected(null)
		setMonth(next.getFullYear(), next.getMonth() + 1)
	}
	const data = resource.data
	const ranking = useRef<HTMLHeadingElement>(null)
	useEffect(() => {
		// On a narrow screen the chosen day is listed below the calendar, out of sight.
		if (selected && ranking.current && ranking.current.getBoundingClientRect().top > window.innerHeight * 0.7) ranking.current.scrollIntoView({ block: 'center' })
	}, [selected])
	const gamesById = new Map(data?.games.map((entry) => [entry.game.id, entry.game]))
	const dayDate = (day: string) => new Date(`${day}T12:00:00`)
	const selectedDay = data?.days.find((day) => day.day === selected)
	const entries = selectedDay
		? selectedDay.games.flatMap(({ gameId, seconds }) => {
				const game = gamesById.get(gameId)
				return game ? [{ game, seconds, sessions: 0 }] : []
			})
		: (data?.games ?? [])
	const mostPlayed = Math.max(1, entries[0]?.seconds ?? 0)
	// Monday first. 1 January 2024 was a Monday.
	const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(language, { weekday: 'short' }).format(new Date(2024, 0, 1 + index)))
	const offset = (date.getDay() + 6) % 7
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
					<p className='gdb-session-total'>
						<strong>{duration(data.totalSeconds)}</strong>
						<span>
							{data.sessionCount === 0 ? (
								t('entryflows.playSessions.emptyMonth')
							) : (
								<>
									{t('entryflows.playSessions.playedDays', { count: data.playedDays })}{' '}
									{data.longest && t('entryflows.playSessions.longest', { time: duration(data.longest.seconds), game: data.longest.gameName })}
								</>
							)}
						</span>
					</p>
					<div className='gdb-session-board'>
						<div className='gdb-session-calendar'>
							{weekdays.map((weekday) => (
								<span key={weekday} className='gdb-session-calendar__weekday' aria-hidden='true'>
									{weekday}
								</span>
							))}
							{data.days.map((day, index) => {
								const style = index === 0 ? { gridColumnStart: offset + 1 } : undefined
								const game = gamesById.get(day.games[0]?.gameId)
								if (!game)
									return (
										<span key={day.day} className='gdb-session-calendar__day is-empty' style={style} aria-hidden='true'>
											<b>{index + 1}</b>
										</span>
									)
								return (
									<button
										key={day.day}
										type='button'
										className='gdb-session-calendar__day'
										style={style}
										aria-pressed={selected === day.day}
										aria-label={`${new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(dayDate(day.day))}: ${duration(day.seconds)}, ${day.games.map((entry) => gamesById.get(entry.gameId)?.name).join(', ')}`}
										onClick={() => setSelected(selected === day.day ? null : day.day)}>
										<GameArtwork game={game} width={160} decorative />
										<span>
											<b>{index + 1}</b>
											<small>{duration(day.seconds)}</small>
										</span>
									</button>
								)
							})}
						</div>
						<section className='gdb-session-ranking' aria-live='polite'>
							<h3 ref={ranking}>
								<span>
									{selectedDay
										? new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(dayDate(selectedDay.day))
										: t('entryflows.playSessions.monthGames')}
								</span>
								{selectedDay && (
									<button type='button' className='gdb-text-button' onClick={() => setSelected(null)}>
										{t('entryflows.playSessions.wholeMonth')}
									</button>
								)}
							</h3>
							{entries.slice(0, limit).map((entry) => (
								<button type='button' className='gdb-session-game' key={entry.game.id} onClick={() => onOpen(entry.game)}>
									<span className='gdb-period-game__cover'>
										<GameArtwork game={entry.game} width={84} decorative />
									</span>
									<span className='gdb-session-game__info'>
										<strong>{entry.game.name}</strong>
										<i style={{ width: `${(entry.seconds / mostPlayed) * 100}%` }} aria-hidden='true' />
										<span>
											<b>{duration(entry.seconds)}</b>
											{entry.sessions > 0 && <small>{t('entryflows.playSessions.sessionCount', { count: entry.sessions })}</small>}
										</span>
									</span>
								</button>
							))}
							{entries.length > limit && (
								<button type='button' className='gdb-button gdb-stats-more' onClick={() => setLimit((value) => value + 8)}>
									{t('gallery.labels.loadMore')}
								</button>
							)}
						</section>
					</div>
				</>
			)}
			<p className='gdb-hint'>{t('entryflows.playSessions.steamNote')}</p>
		</div>
	)
}
