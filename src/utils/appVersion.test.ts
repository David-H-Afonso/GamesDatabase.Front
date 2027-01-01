import { followUpdates, isOutdated, reloadOnce } from './appVersion'

const page = (entry: string) => `<!doctype html><script defer src="/env-config.js"></script><script type="module" src="${entry}"></script>`
const serve = (entry: string, status = 200) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(page(entry), { status })))
const reload = vi.fn()

beforeEach(() => {
	sessionStorage.clear()
	reload.mockReset()
	vi.stubGlobal('location', { ...window.location, reload })
	const script = document.createElement('script')
	script.type = 'module'
	script.setAttribute('src', '/assets/index-old.js')
	document.head.append(script)
})
afterEach(() => {
	document.head.querySelector('script[src="/assets/index-old.js"]')?.remove()
	vi.unstubAllGlobals()
})

describe('isOutdated', () => {
	it('is true only when the server has another version', async () => {
		serve('/assets/index-old.js')
		expect(await isOutdated()).toBe(false)
		serve('/assets/index-new.js')
		expect(await isOutdated()).toBe(true)
	})

	it('is false when the server fails or cannot be reached', async () => {
		serve('/assets/index-new.js', 502)
		expect(await isOutdated()).toBe(false)
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
		expect(await isOutdated()).toBe(false)
	})
})

it('does not reload twice in a row', () => {
	expect(reloadOnce()).toBe(true)
	expect(reloadOnce()).toBe(false)
	expect(reload).toHaveBeenCalledTimes(1)
})

describe('followUpdates', () => {
	const start = () => {
		let listener: (state: { location: { pathname: string } }) => void = () => {}
		followUpdates({ state: { location: { pathname: '/library' } }, subscribe: (next) => (listener = next) })
		return (pathname: string) => listener({ location: { pathname } })
	}
	const comeBack = async () => {
		document.dispatchEvent(new Event('visibilitychange'))
		await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
		await new Promise((resolve) => setTimeout(resolve))
	}

	it('waits for the next change of screen to load the new version', async () => {
		serve('/assets/index-new.js')
		const go = start()
		await comeBack()
		expect(reload).not.toHaveBeenCalled()
		go('/library')
		expect(reload).not.toHaveBeenCalled()
		go('/')
		expect(reload).toHaveBeenCalledTimes(1)
	})

	it('does nothing while the version is the same', async () => {
		serve('/assets/index-old.js')
		const go = start()
		await comeBack()
		go('/')
		expect(reload).not.toHaveBeenCalled()
	})
})
