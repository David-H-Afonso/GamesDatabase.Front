import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getGamePlaySessions } from '@/services/PlaySessionsService'
import { groupSessions, sessionDuration, sessionSpan } from '@/utils/playSessions'
import type { PlaySession, PlaySessionRecord } from '@/models/api/PlaySessions'
import '@/components/Collection/PlaySessions.scss'

export const GameSessionsTab = ({ gameId }: { gameId: number }) => {
	const { t, i18n } = useTranslation()
	const [limit, setLimit] = useState(30)
	const resource = useCollectionResource(`game-sessions:${gameId}`, (signal) => getGamePlaySessions(gameId, signal))
	const language = i18n.resolvedLanguage ?? i18n.language
	const duration = (seconds: number) => sessionDuration(seconds, t, language)
	const time = (date: string) => new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' }).format(new Date(date))
	const source = (value: string) =>
		value === 'steam-shortcut' ? t('entryflows.playSessions.steamShortcut') : value === 'steam' ? 'Steam' : value === 'playnite' ? 'Playnite' : value
	const times = (record: Pick<PlaySessionRecord, 'startUtc' | 'endUtc'>) => `${time(record.startUtc)}${record.endUtc ? ` – ${time(record.endUtc)}` : ''}`
	const length = (record: Pick<PlaySessionRecord, 'endUtc' | 'seconds'>) => (record.endUtc ? duration(record.seconds) : t('entryflows.playSessions.noEnd'))
	if (resource.error && !resource.data)
		return (
			<p role='alert' className='gdb-error'>
				{t('gallery.common.loadError')}{' '}
				<button className='gdb-text-button' type='button' onClick={resource.refresh}>
					{t('gallery.common.retry')}
				</button>
			</p>
		)
	if (!resource.data) return <p role='status'>{t('gallery.common.loading')}</p>
	const { sessions, totalSeconds } = resource.data
	if (!sessions.length) return <p>{t('entryflows.playSessions.empty')}</p>
	const last = new Date(sessions[0].startUtc)
	const today = new Date()
	const ago = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(last.getFullYear(), last.getMonth(), last.getDate())) / 86400000)
	const lastLabel =
		ago === 0 || ago === 1 ? new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(-ago, 'day') : new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(last)
	const seenBy = (session: PlaySession) =>
		new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format([...new Set(session.records.map((record) => source(record.source)))])
	const months = groupSessions(sessions)
	const dayCount = months.reduce((count, month) => count + month.days.length, 0)
	let remaining = limit
	return (
		<div className='gdb-play-sessions'>
			{resource.error && (
				<p role='alert' className='gdb-error'>
					{t('gallery.common.loadError')}{' '}
					<button className='gdb-text-button' type='button' onClick={resource.refresh}>
						{t('gallery.common.retry')}
					</button>
				</p>
			)}
			<p className='gdb-session-total'>
				<strong>{duration(totalSeconds)}</strong>
				<span>{t('entryflows.playSessions.summary', { count: sessions.length, last: lastLabel })}</span>
			</p>
			{months.map((month) => {
				const visible = month.days.slice(0, Math.max(0, remaining))
				remaining -= visible.length
				if (!visible.length) return null
				return (
					<section key={month.key} className='gdb-session-month'>
						<h3>
							<span>{new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(month.date)}</span> <small>{duration(month.seconds)}</small>
						</h3>
						<div className='gdb-session-hours' aria-hidden='true'>
							{[0, 6, 12, 18, 24].map((hour) => (
								<span key={hour}>{hour}</span>
							))}
						</div>
						{visible.map((day) => (
							<details key={day.key} className='gdb-session-day'>
								<summary>
									<span className='gdb-session-day__date'>
										<b>{day.date.getDate()}</b> {new Intl.DateTimeFormat(language, { weekday: 'short' }).format(day.date)}
									</span>
									<span className='gdb-session-day__track' aria-hidden='true'>
										{day.sessions.map((session, index) => {
											const span = sessionSpan(session)
											return (
												<i
													key={index}
													className={!session.endUtc ? 'is-open' : span.overnight ? 'is-overnight' : undefined}
													style={{ left: `${span.left}%`, width: `${span.width}%` }}
												/>
											)
										})}
									</span>
									<strong>{day.seconds > 0 || day.sessions.some((session) => session.endUtc) ? duration(day.seconds) : '—'}</strong>
								</summary>
								<ul>
									{day.sessions.map((session, index) => (
										<li key={index}>
											<span>{times(session)}</span>
											<small>{t('entryflows.playSessions.seenBy', { sources: seenBy(session) })}</small>
											<b>{length(session)}</b>
										</li>
									))}
								</ul>
							</details>
						))}
					</section>
				)
			})}
			{dayCount > limit && (
				<button className='gdb-button gdb-stats-more' type='button' onClick={() => setLimit((value) => value + 30)}>
					{t('entryflows.playSessions.more')}
				</button>
			)}
		</div>
	)
}
