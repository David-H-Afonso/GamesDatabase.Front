import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getGamePlaySessions } from '@/services/PlaySessionsService'
import { groupSessions, sessionDuration } from '@/utils/playSessions'
import type { PlaySessionRecord } from '@/models/api/PlaySessions'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import '@/components/Collection/PlaySessions.scss'

export const GameSessionsTab = ({ gameId }: { gameId: number }) => {
	const { t, i18n } = useTranslation()
	const [limit, setLimit] = useState(50)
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
	const delta = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(last.getFullYear(), last.getMonth(), last.getDate())) / 86400000)
	const lastLabel =
		delta === 0
			? t('entryflows.playSessions.today')
			: delta === 1
				? t('entryflows.playSessions.yesterday')
				: new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(last)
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
			<div className='gdb-session-metrics'>
				<div>
					<strong>{duration(totalSeconds)}</strong>
					<span>{t('entryflows.playSessions.played')}</span>
				</div>
				<div>
					<strong>{lastLabel}</strong>
					<span>{t('entryflows.playSessions.last')}</span>
				</div>
				<div>
					<strong>{new Intl.NumberFormat(language).format(sessions.length)}</strong>
					<span>{t('entryflows.playSessions.tab')}</span>
				</div>
			</div>
			{[...groupSessions(sessions)].map(([key, group]) => {
				const visible = group.sessions.slice(0, Math.max(0, remaining))
				remaining -= visible.length
				if (!visible.length) return null
				const date = new Date(group.sessions[0].startUtc)
				return (
					<section key={key} className='gdb-session-month'>
						<h3>
							<span>{new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(date)}</span> <small>{duration(group.seconds)}</small>
						</h3>
						<ul>
							{visible.map((session, index) => {
								const sources = [...new Set(session.records.map((record) => source(record.source)))]
								return (
									<li key={`${session.startUtc}-${index}`}>
										<strong>{new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric' }).format(new Date(session.startUtc))}</strong>
										<div>
											<p>
												<span>{times(session)}</span> <b>{length(session)}</b>
											</p>
											{sources.length > 1 ? (
												<details>
													<summary>
														{t('entryflows.playSessions.merged', { sources: new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(sources) })}
														<CollectionIcon name='down' />
													</summary>
													<ul>
														{session.records.map((record, i) => (
															<li key={i}>
																<span>{`${source(record.source)}, ${times(record)}`}</span> <b>{length(record)}</b>
															</li>
														))}
													</ul>
												</details>
											) : (
												<small>{sources[0]}</small>
											)}
										</div>
									</li>
								)
							})}
						</ul>
					</section>
				)
			})}
			{sessions.length > limit && (
				<button className='gdb-button' type='button' onClick={() => setLimit((value) => value + 50)}>
					{t('entryflows.playSessions.more')}
				</button>
			)}
		</div>
	)
}
