// Playwright page on the isolated environment, with everything else blocked.
import { chromium } from 'playwright-core'

// One in seven has no artwork, so the fallback is visible too.
export function steamArtwork(appId) {
	if (appId % 7 === 6) return { status: 404 }
	const hue = (appId * 47) % 360
	const x = 60 + ((appId * 31) % 300)
	const body = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215" viewBox="0 0 460 215"><rect width="460" height="215" fill="hsl(${hue} 45% 22%)"/><circle cx="${x}" cy="70" r="90" fill="hsl(${(hue + 40) % 360} 65% 52%)"/><path d="M0 215 L150 95 L270 180 L350 120 L460 215Z" fill="hsl(${(hue + 200) % 360} 40% 14%)"/><rect x="24" y="160" width="${120 + (appId % 90)}" height="16" fill="hsl(0 0% 96%)"/></svg>`
	return { contentType: 'image/svg+xml', body }
}

export async function openBrowser({ webUrl, apiUrl }, { width = 1440, height = 900, theme = 'gallery', language = 'en' } = {}) {
	const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
	const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, reducedMotion: 'reduce' })
	const blocked = []
	// The linked account is synthetic: answer the Steam reads and artwork locally.
	const fixtures = {
		'/api/steam/library': [],
		'/api/steam/profile': { steamId: '76561190000000000', personaName: 'Synthetic player' },
	}
	await context.route('**/*', (route) => {
		const url = new URL(route.request().url())
		if (url.origin === apiUrl && url.pathname in fixtures) return route.fulfill({ json: fixtures[url.pathname] })
		const art = /(^|\.)steamstatic\.com$/.test(url.hostname) && url.pathname.match(/\/apps\/(\d+)\//)
		if (art) return route.fulfill(steamArtwork(Number(art[1])))
		if ([webUrl, apiUrl].includes(url.origin) || ['data:', 'blob:'].includes(url.protocol)) return route.continue()
		blocked.push(url.href)
		return route.abort()
	})
	await context.addInitScript(
		([theme, language]) => {
			localStorage.setItem('theme', theme)
			localStorage.setItem('theme-default', 'gta-iv')
			localStorage.setItem('i18nextLng', language)
		},
		[theme, language]
	)
	const page = await context.newPage()
	page.setDefaultTimeout(15_000)
	await page.goto(webUrl)
	// Default Admin has no password: selecting it signs in.
	await page.locator('#username').fill('Admin')
	await page.locator('form button[type="submit"]').click()
	await page.waitForURL((url) => !url.hash.includes('login'))
	return { browser, context, page, blocked }
}
