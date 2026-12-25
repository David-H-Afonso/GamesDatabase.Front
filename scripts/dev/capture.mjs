#!/usr/bin/env node
// Screenshots of the main screens on an isolated environment.
//
//   npm run capture -- [--out .tmp/captures] [--only home,library] [--widths 1440,390] [--theme gallery] [--lang en] [--wishlist 24] [--no-build]
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { FRONT } from '../test/processes.mjs'
import { openBrowser } from './browser.mjs'
import { startEnvironment } from './isolated-env.mjs'

export const SCREENS = {
	home: '/#/',
	library: '/#/library',
	statistics: '/#/statistics',
	playlists: '/#/playlists',
	playlist: '/#/playlists/1',
	focus: '/#/focus',
	shelves: '/#/shelves',
	settings: '/#/settings',
	game: '/#/games/1',
	// Steam opens on the account tab; the wishlist is chosen below.
	wishlist: '/#/admin/steam',
	...Object.fromEntries(['users', 'platforms', 'status', 'play-with', 'data-export', 'game-views', 'audit-log', 'preferences', 'steam'].map((tab) => [`admin-${tab}`, `/#/admin/${tab}`])),
}

const { values } = parseArgs({ options: { out: { type: 'string' }, only: { type: 'string' }, widths: { type: 'string' }, theme: { type: 'string' }, lang: { type: 'string' }, wishlist: { type: 'string' }, 'no-build': { type: 'boolean' } } })
const out = resolve(FRONT, values.out ?? '.tmp/captures')
mkdirSync(out, { recursive: true })
const names = values.only?.split(',') ?? Object.keys(SCREENS)
const environment = await startEnvironment({ build: !values['no-build'], wishlist: values.wishlist ? Number(values.wishlist) : undefined })
try {
	for (const width of (values.widths ?? '1440,390').split(',').map(Number)) {
		const { browser, page } = await openBrowser(environment, { width, height: width < 500 ? 844 : 900, theme: values.theme, language: values.lang })
		for (const name of names) {
			await page.goto(`${environment.webUrl}${SCREENS[name]}`)
			await page.waitForLoadState('networkidle')
			if (name === 'wishlist') {
				await page.locator('.import-tabs button').nth(2).click()
				await page.waitForLoadState('networkidle')
				await page.waitForTimeout(300)
			}
			await page.screenshot({ path: join(out, `${name}-${width}.png`) })
			console.log(join(out, `${name}-${width}.png`))
		}
		await browser.close()
	}
} finally {
	await environment.close()
}
