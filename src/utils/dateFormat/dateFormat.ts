import i18n from 'i18next'

/** Dates follow the app's language, not the browser's. */
export const formatDate = (value: string | Date): string => new Date(value).toLocaleDateString(i18n.language || undefined)
export const formatDateTime = (value: string | Date): string => new Date(value).toLocaleString(i18n.language || undefined)

export const formatToLocaleDate = (dateString?: string): string => {
	if (!dateString) return ''
	try {
		return formatDate(dateString)
	} catch {
		return 'Invalid Date'
	}
}
