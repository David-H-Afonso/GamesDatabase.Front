// Playwright page on the isolated environment, with everything else blocked.
import { chromium } from 'playwright-core'

export async function openBrowser({ webUrl, apiUrl }, { width = 1440, height = 900, theme = 'gallery', language = 'en' } = {}) {
	const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
	const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, reducedMotion: 'reduce' })
	const blocked = []
	await context.route('**/*', (route) => {
		const url = new URL(route.request().url())
		if ([webUrl, apiUrl].includes(url.origin) || ['data:', 'blob:'].includes(url.protocol)) return route.continue()
		blocked.push(url.href)
		return route.abort()
	})
	await context.addInitScript(
		([theme, language]) => {
			localStorage.setItem('theme', theme)
			localStorage.setItem('i18nextLng', language)
		},
		[theme, language],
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
