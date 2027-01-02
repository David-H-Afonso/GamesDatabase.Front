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

export const groupSessions = (sessions: PlaySession[]) => {
	const groups = new Map<string, { sessions: PlaySession[]; seconds: number }>()
	for (const session of sessions) {
		const key = sessionMonthKey(new Date(session.startUtc))
		const group = groups.get(key) ?? { sessions: [], seconds: 0 }
		group.sessions.push(session)
		group.seconds += session.seconds
		groups.set(key, group)
	}
	return groups
}
