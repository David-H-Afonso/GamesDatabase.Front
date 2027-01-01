const RELOADED_AT = 'gdb-reloaded-at'
const RELOAD_PAUSE = 60_000

const entryOf = (page: Document) => page.querySelector('script[type="module"][src]')?.getAttribute('src')

/** Whether the server already has another version of the app. False when it cannot be known. */
export const isOutdated = async () => {
	const current = entryOf(document)
	if (!current) return false
	try {
		const response = await fetch('/index.html', { cache: 'no-store' })
		if (!response.ok) return false
		const latest = entryOf(new DOMParser().parseFromString(await response.text(), 'text/html'))
		return Boolean(latest) && latest !== current
	} catch {
		return false
	}
}

/** Reload the page, unless it has just been done: a broken update must show its error, not reload for ever. */
export const reloadOnce = () => {
	try {
		if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < RELOAD_PAUSE) return false
		sessionStorage.setItem(RELOADED_AT, String(Date.now()))
	} catch {
		return false
	}
	window.location.reload()
	return true
}

type Router = { subscribe: (listener: (state: { location: { pathname: string } }) => void) => unknown; state: { location: { pathname: string } } }

/** Coming back to a page from an earlier version, the next change of screen loads the new one. Nothing is interrupted. */
export const followUpdates = (router: Router) => {
	let outdated = false
	let pathname = router.state.location.pathname
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible' && !outdated) void isOutdated().then((value) => (outdated = value))
	})
	router.subscribe(({ location }) => {
		if (location.pathname === pathname) return
		pathname = location.pathname
		if (outdated) reloadOnce()
	})
}
