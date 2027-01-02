import type { TFunction } from 'i18next'
import type { PlaySession } from '@/models/api/PlaySessions'

export const sessionDuration = (seconds: number, t: TFunction, language: string) => {
	const minutes = Math.floor(seconds / 60)
	if (seconds > 0 && !minutes) return t('entryflows.playSessions.underMinute')
	const unit = (value: number, name: 'hour' | 'minute') => new Intl.NumberFormat(language, { style: 'unit', unit: name, unitDisplay: 'short' }).format(value)
	const hours = Math.floor(minutes / 60)
	return [hours > 0 && unit(hours, 'hour'), (minutes % 60 > 0 || !hours) && unit(minutes % 60, 'minute')].filter(Boolean).join(' ')
}

export const sessionMonthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

const dayKey = (date: Date) => `${sessionMonthKey(date)}-${String(date.getDate()).padStart(2, '0')}`

export interface SessionDay {
	key: string
	date: Date
	seconds: number
	sessions: PlaySession[]
}

// Newest first, as the sessions come; within a day, in the order they were played.
export const groupSessions = (sessions: PlaySession[]) => {
	const months = new Map<string, { key: string; date: Date; seconds: number; days: SessionDay[] }>()
	for (const session of sessions) {
		const date = new Date(session.startUtc)
		const monthKey = sessionMonthKey(date)
		const month = months.get(monthKey) ?? { key: monthKey, date, seconds: 0, days: [] }
		months.set(monthKey, month)
		month.seconds += session.seconds
		const key = dayKey(date)
		let day = month.days.find((item) => item.key === key)
		if (!day) month.days.push((day = { key, date, seconds: 0, sessions: [] }))
		day.seconds += session.seconds
		day.sessions.unshift(session)
	}
	return [...months.values()]
}

// Where a session falls in its day, in percent. One that passes midnight stays in the day it started.
export const sessionSpan = (session: Pick<PlaySession, 'startUtc' | 'endUtc'>) => {
	const start = new Date(session.startUtc)
	const left = ((start.getHours() * 60 + start.getMinutes()) / 1440) * 100
	const minutes = session.endUtc ? (Date.parse(session.endUtc) - start.getTime()) / 60000 : 0
	const width = (minutes / 1440) * 100
	return { left, width: Math.min(width, 100 - left), overnight: left + width > 100 }
}
