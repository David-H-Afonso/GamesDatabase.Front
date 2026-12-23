import { environment } from '@/environments'

// Provider CDNs blocked by some ISP routes are fetched by the API and served same-origin.
const serverProxiedArtworkHosts = new Set(['cdn.steamgriddb.com', 'cdn2.steamgriddb.com', 'gamesdb-images.launchbox.gg'])

export const safeArtworkUrl = (value: string | null | undefined): string | null => {
	if (!value) return null
	try {
		const sample = /^\/sample-artwork\/(?:amber|orbit|harbor)-(?:hero|cover|logo)\.svg$/.test(value)
		const url = sample && typeof window !== 'undefined' ? new URL(value, window.location.origin) : new URL(value)
		return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
	} catch {
		return null
	}
}

/** Display URL for validated artwork; keeps stored metadata URLs untouched. */
export const artworkImageUrl = (value: string | null | undefined): string | null => {
	const safe = safeArtworkUrl(value)
	if (!safe) return null
	const url = new URL(safe)
	if (url.protocol !== 'https:' || !serverProxiedArtworkHosts.has(url.hostname.toLowerCase())) return safe
	const base = environment.baseUrl.replace(/\/+$/, '')
	return `${base}${environment.apiRoutes.artworkImages.proxy}?url=${encodeURIComponent(url.href)}`
}

/** A bounded, abortable validation before replacing any artwork draft value. */
export const preloadArtwork = (value: string, signal?: AbortSignal): Promise<boolean> => {
	const url = artworkImageUrl(value)
	if (!url || signal?.aborted) return Promise.resolve(false)
	return new Promise((resolve) => {
		const image = new Image()
		let complete = false
		const finish = (loaded: boolean) => {
			if (complete) return
			complete = true
			clearTimeout(timer)
			signal?.removeEventListener('abort', cancel)
			image.onload = null
			image.onerror = null
			if (!loaded) image.src = ''
			resolve(loaded)
		}
		const cancel = () => finish(false)
		const timer = setTimeout(cancel, 10000)
		image.onload = () => {
			if (typeof image.decode === 'function')
				void image
					.decode()
					.then(() => finish(image.naturalWidth > 0))
					.catch(cancel)
			else finish(image.naturalWidth > 0)
		}
		image.onerror = cancel
		signal?.addEventListener('abort', cancel, { once: true })
		image.src = url
	})
}
