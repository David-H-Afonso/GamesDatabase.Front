/** Thunks reject with the message text, services with an error that carries the API code. */
export const saveErrorKey = (error: unknown) => {
	const { code, message } = (error ?? {}) as { code?: string; message?: string }
	return `${code ?? ''} ${message ?? String(error)}`.includes('databaseBusy') ? 'gallery.common.databaseBusy' : 'gallery.common.saveError'
}
