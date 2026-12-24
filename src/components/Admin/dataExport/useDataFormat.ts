import { useTranslation } from 'react-i18next'

export const useDataFormat = () => {
	const { t, i18n } = useTranslation()

	const formatOptionalDate = (date?: string) => {
		if (!date) return t('admin.dataExport.noDate')
		const parsed = new Date(date)
		if (Number.isNaN(parsed.getTime())) return date
		return parsed.toLocaleDateString(i18n.language)
	}

	const formatMetric = (value?: number, suffix = '') => (value === null || value === undefined ? '—' : `${value}${suffix}`)

	const formatPlaytime = (minutes?: number) => {
		if (!minutes) return t('admin.dataExport.noTime')
		const hours = Math.floor(minutes / 60)
		const mins = minutes % 60
		return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
	}

	const formatBytes = (bytes?: number) => {
		if (bytes === null || bytes === undefined) return t('admin.dataExport.unknownSize')
		if (bytes < 1024) return `${bytes} B`
		const units = ['KB', 'MB', 'GB', 'TB']
		let value = bytes / 1024
		let unitIndex = 0
		while (value >= 1024 && unitIndex < units.length - 1) {
			value /= 1024
			unitIndex++
		}
		return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`
	}

	return { formatOptionalDate, formatMetric, formatPlaytime, formatBytes }
}
