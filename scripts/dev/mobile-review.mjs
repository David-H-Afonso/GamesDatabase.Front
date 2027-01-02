#!/usr/bin/env node
// What "reviewed on a phone" means here: every screen and sheet captured at phone size with a large
// collection, automatic layout checks, and the real tasks done from start to end. It fails when a check
// or a task fails; the captures still have to be looked at one by one.
//
//   npm run review:mobile -- [--out .tmp/mobile] [--only wishlist,home] [--runs dark:393:es,light:360:en] [--no-build] [--skip-flows]
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { FRONT } from '../test/processes.mjs'
import { openBrowser } from './browser.mjs'
import { startEnvironment } from './isolated-env.mjs'

const { values } = parseArgs({
	options: {
		'out': { type: 'string', default: '.tmp/mobile' },
		'only': { type: 'string' },
		'runs': { type: 'string', default: 'dark:393:es,light:360:en' },
		'no-build': { type: 'boolean' },
		'skip-flows': { type: 'boolean' },
	},
})
const out = resolve(FRONT, values.out)
mkdirSync(out, { recursive: true })

const ADMIN = [
	'users',
	'platforms',
	'status',
	'play-with',
	'played-status',
	'replay-types',
	'data-export',
	'audit-log',
	'backup-schedule-users',
	'preferences',
	'steam',
]
const click =
	(selector, index = 0) =>
	(page) =>
		page.locator(selector).nth(index).click()
/** [path, what to do there]. */
const SCREENS = {
	'home': ['/'],
	'library': ['/library'],
	'library-playlists': ['/library', click('.gdb-library-playlists > button')],
	'library-playlist': ['/library?playlist=5'],
	'library-rows': ['/library', click('.game-filters-chips__view-btn', 1)],
	'library-covers': ['/library', click('.game-filters-chips__view-btn', 2)],
	'library-filters': ['/library', click('.game-filters-chips__advanced-btn')],
	'library-selection': ['/library', click('.gdb-count-select')],
	'library-bulk-edit': [
		'/library',
		async (page) => (
			await click('.gdb-count-select')(page),
			await click('.gdb-game-select-target')(page),
			await click('.gdb-game-select-target', 1)(page),
			await click('.gdb-bulk-toolbar .gdb-context-menu>button')(page),
			await click('[data-bulk-action="edit"]:visible')(page)
		),
	],
	'add-game': ['/library', click('.gdb-header__add:visible')],
	'profile': ['/library', click('.gdb-profile-button')],
	'search': ['/library', click('.app-header__cmdk')],
	'game': ['/games/1'],
	'playlists': ['/playlists'],
	'playlist-folders': ['/playlists', click('.playlist-library__collapse')],
	'playlist': ['/playlists/1'],
	'playlist-selection': [
		'/playlists/1',
		async (page) => (
			await click('.playlist-select')(page),
			await click('.playlist-game .gdb-game-select-target')(page),
			await click('.playlist-game .gdb-game-select-target', 1)(page)
		),
	],
	'playlist-selection-menu': [
		'/playlists/1',
		async (page) => (
			await click('.playlist-select')(page),
			await click('.playlist-game .gdb-game-select-target')(page),
			await click('.gdb-bulk-toolbar .gdb-context-menu>button')(page)
		),
	],
	'statistics': ['/statistics'],
	...Object.fromEntries(['year', 'achievements', 'completion', 'time', 'ranking', 'developers', 'replay'].map((tab) => [`statistics-${tab}`, [`/statistics?tab=${tab}`]])),
	'statistics-replay-games': [
		'/statistics?tab=replay',
		async (page) => (await click('.gdb-activity-bars button', 6)(page), await page.locator('.gdb-replay__games').scrollIntoViewIfNeeded()),
	],
	'statistics-replay-playlist': ['/statistics?tab=replay', click('.gdb-replay__games-heading > .gdb-text-button')],
	'statistics-replay-end': ['/statistics?tab=replay', (page) => page.locator('.gdb-replay__side').scrollIntoViewIfNeeded()],
	'focus': ['/focus'],
	'shelves': ['/shelves'],
	'settings': ['/settings'],
	'wishlist': ['/wishlist'],
	'wishlist-filters': ['/wishlist', click('.wl-filter-toggle')],
	'wishlist-selection': ['/wishlist', click('.wl-toolbar > .gdb-icon-button')],
	'wishlist-list-menu': ['/wishlist', click('.wl-actions .gdb-icon-button')],
	'wishlist-game-menu': ['/wishlist', click('.wl-card .gdb-icon-button[aria-haspopup]')],
	'wishlist-detail': ['/wishlist', click('.wl-card .wl-name')],
	'wishlist-mark': ['/wishlist', async (page) => (await click('.wl-card .wl-name')(page), await click('.wl-sheet__advice button')(page))],
	...Object.fromEntries(ADMIN.map((tab) => [`admin-${tab}`, [`/admin/${tab}`]])),
}

/** Problems a capture may hide: sideways scroll, a list that scrolls inside the page, cut texts. */
const inspect = () => {
	const width = document.documentElement.clientWidth
	const dialog = [...document.querySelectorAll('dialog[open]')].at(-1)
	const scope = dialog ?? document.querySelector('main')
	const visible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && element.getClientRects().length > 0
	const name = (element) =>
		`${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') || element.textContent || element.id || element.className).trim().slice(0, 32)}"`
	/** Right edge of the text a person can see; texts only for screen readers are one pixel wide. */
	const shownText = (element) => {
		const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
		let right = -Infinity
		while (texts.nextNode()) {
			const parent = texts.currentNode.parentElement
			if (
				!texts.currentNode.data.trim() ||
				parent.clientWidth === 1 ||
				parent.closest('.sr-only') ||
				getComputedStyle(parent).textOverflow === 'ellipsis' ||
				parseFloat(getComputedStyle(parent).fontSize) < 2
			)
				continue
			const range = document.createRange()
			range.selectNodeContents(texts.currentNode)
			right = Math.max(right, range.getBoundingClientRect().right)
		}
		return right
	}
	const all = [...scope.querySelectorAll('*')].filter(visible)
	const problems = []
	if (document.documentElement.scrollWidth > width) problems.push(`the page scrolls sideways by ${document.documentElement.scrollWidth - width}px`)
	for (const element of all) {
		const style = getComputedStyle(element)
		if (!dialog && /auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1 && element.clientHeight > 200)
			problems.push(`${name(element)} scrolls inside the page`)
		if (
			/^(BUTTON|H1|H2|H3)$/.test(element.tagName) &&
			element.clientWidth > 30 &&
			style.textOverflow !== 'ellipsis' &&
			shownText(element) > element.getBoundingClientRect().right + 2
		)
			problems.push(`${name(element)} is cut`)
	}
	return problems
}

const expect = (condition, message) => {
	if (!condition) throw new Error(message)
}
const text = (page, selector) => page.locator(selector).allTextContents()
const wishlist = async (page, search) => {
	await page.goto('about:blank')
	await page.goto(`${environment.webUrl}/wishlist`)
	await page.locator('.wl-search').fill(search)
}
const choose = async (page, entry) => {
	await page.locator('.wl-card .gdb-icon-button[aria-haspopup]').first().click()
	await page.locator('dialog[open]').getByRole('button', { name: entry, exact: true }).click()
}
const settled = (page) => page.waitForFunction(() => !document.querySelector('dialog[open]'))

/** Tasks from start to end, in English. */
const FLOWS = {
	'reach the wishlist from any page': async (page) => {
		await page.goto(`${environment.webUrl}/statistics`)
		await page.locator('.gdb-mobile-nav a[href="/wishlist"]').click()
		await page.locator('.wl-card').first().waitFor()
	},
	'open a wished game and come back to the same place': async (page) => {
		await wishlist(page, 'Willow')
		await choose(page, 'Open in GDB')
		await page.locator('dialog.gdb-game-sheet[open]').waitFor()
		await page.keyboard.press('Escape')
		await settled(page)
		expect(page.url().endsWith('/wishlist'), `it ended at ${page.url()}`)
		expect((await page.locator('.wl-search').inputValue()) === 'Willow', 'the search was lost')
	},
	'leave the wishlist and go back': async (page) => {
		await wishlist(page, '')
		await page.locator('.wl-card').nth(30).scrollIntoViewIfNeeded()
		const before = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(window.scrollY))))
		await page.locator('.gdb-mobile-nav a[href="/library"]').click()
		await page.locator('.gdb-library-results .game-card').first().waitFor()
		await page.goBack()
		await page.locator('.wl-card').nth(30).waitFor()
		await page.waitForTimeout(200)
		const after = await page.evaluate(() => window.scrollY)
		expect(before > 1000 && Math.abs(after - before) < 5, `it was at ${before}px and came back at ${after}px`)
	},
	'the next page starts at its first game': async (page) => {
		await wishlist(page, '')
		await page.locator('.wl-pagination .gdb-button').last().click()
		await page.waitForTimeout(300)
		const top = await page
			.locator('.wl-card')
			.first()
			.evaluate((card) => card.getBoundingClientRect().top)
		expect(top > 0 && top < 300, `the first game is at ${Math.round(top)}px`)
	},
	'mark a game by hand and go back to automatic': async (page) => {
		await wishlist(page, 'Meridian Tides')
		const automatic = await text(page, '.wl-card .wl-verdict')
		await choose(page, 'Mark as…')
		await page.locator('dialog[open]').getByRole('button', { name: 'Super deal', exact: true }).click()
		await settled(page)
		await wishlist(page, 'Meridian Tides')
		await page.getByText('Marked by you').waitFor()
		expect((await text(page, '.wl-card .wl-verdict'))[0] === 'Super deal', 'the mark was not saved')
		await choose(page, 'Mark as…')
		await page
			.locator('dialog[open]')
			.getByRole('button', { name: /^Automatic/ })
			.click()
		await settled(page)
		expect((await text(page, '.wl-card .wl-verdict'))[0] === automatic[0], 'it did not go back to the calculated one')
	},
	'take an owned game off the list': async (page) => {
		await wishlist(page, 'Quartz Odyssey')
		const before = await page.locator('.wl-card').count()
		await choose(page, 'I already have it')
		await page.getByRole('button', { name: 'Undo' }).click()
		await page.waitForFunction((count) => document.querySelectorAll('.wl-card').length === count, before)
		await choose(page, 'I already have it')
		await page.waitForFunction((count) => document.querySelectorAll('.wl-card').length === count - 1, before)
		await wishlist(page, 'Quartz Odyssey')
		await page.waitForTimeout(500)
		expect((await page.locator('.wl-card').count()) === before - 1, 'it came back after loading the list again')
	},
	'open a game of a Steam Replay and come back to the same place': async (page) => {
		await page.goto(`${environment.webUrl}/statistics?tab=replay`)
		const game = page.locator('.gdb-replay__games li button.gdb-replay__game').first()
		await game.scrollIntoViewIfNeeded()
		const before = await page.evaluate(() => window.scrollY)
		await game.click()
		await page.locator('dialog.gdb-game-sheet[open]').waitFor()
		await page.keyboard.press('Escape')
		await settled(page)
		const after = await page.evaluate(() => window.scrollY)
		expect(page.url().includes('tab=replay') && Math.abs(after - before) < 5, `it ended at ${page.url()}, from ${before}px to ${after}px`)
	},
	'make a playlist from a Steam Replay, add its games to another and take some off': async (page) => {
		await page.goto(`${environment.webUrl}/statistics?tab=replay`)
		await page.getByRole('button', { name: 'Create playlist' }).click()
		const dialog = page.locator('dialog[open]')
		await dialog.getByText('Top 10', { exact: true }).click()
		await dialog.getByRole('button', { name: 'Create with 10 games' }).click()
		await dialog.getByRole('button', { name: 'Open playlist' }).click()
		await page.getByRole('heading', { name: 'Steam 2026', level: 1 }).waitFor()
		const games = page.locator('.playlist-game')
		expect((await games.count()) === 10, `it has ${await games.count()} games`)
		await page.locator('.playlist-select').click()
		for (const index of [0, 1, 2]) await games.nth(index).locator('.gdb-game-select-target').click()
		const more = page.locator('.gdb-bulk-toolbar .gdb-context-menu > button')
		await more.click()
		await page.getByRole('button', { name: 'Add to playlist' }).click()
		await dialog.getByText('One I already have').click()
		await dialog.getByRole('button', { name: /^Weekend shortlist/ }).click()
		await dialog.getByRole('button', { name: 'Add 3 games' }).click()
		await dialog.getByText('3 games added to').waitFor()
		await dialog.getByRole('button', { name: 'Stay here' }).click()
		await more.click()
		await page.getByRole('button', { name: 'Remove from playlist' }).click()
		await page.getByRole('alertdialog').getByRole('button', { name: 'Remove from playlist' }).click()
		await page.waitForFunction(() => document.querySelectorAll('.playlist-game').length === 7)
		await page.reload()
		await games.first().waitFor()
		expect((await games.count()) === 7, 'the removed games came back')
	},
	'filter the library by a playlist, sort it and go back to everything': async (page) => {
		const shown = (count) =>
			page.waitForFunction(
				(games) => document.querySelector('.gdb-library[aria-busy=false]') && document.querySelectorAll('.gdb-library-results .game-card').length === games,
				count
			)
		await page.goto(`${environment.webUrl}/library`)
		const names = async () => (await text(page, '.gdb-library-results .game-card h3')).join()
		await page.locator('.gdb-library-results .game-card').first().waitFor()
		await settled(page)
		const everything = await names()
		await page.locator('.gdb-library-playlists > button').click()
		await page
			.locator('dialog[open]')
			.getByRole('button', { name: /^Backlog/ })
			.first()
			.click()
		await shown(20)
		const inOrder = await names()
		await page.locator('#sort-select').selectOption('updatedat')
		await page.waitForFunction((before) => [...document.querySelectorAll('.gdb-library-results .game-card h3')].map((name) => name.innerText).join() !== before, inOrder)
		await shown(20)
		expect((await names()) !== inOrder && page.url().includes('/library?playlist='), 'it was not sorted inside the playlist')
		await page.locator('#sort-select').selectOption('playlist')
		await page.waitForTimeout(500)
		await shown(20)
		expect((await names()) === inOrder, 'the order of the list was lost')
		await page.getByRole('link', { name: 'Whole library' }).click()
		await shown(56)
		expect((await names()) === everything, 'the library did not come back as it was')
	},
	'open a game of the library and close it in the same place': async (page) => {
		await page.goto(`${environment.webUrl}/library`)
		const card = page.locator('.gdb-library-results .game-card').nth(12)
		await card.scrollIntoViewIfNeeded()
		const before = await page.evaluate(() => window.scrollY)
		await card.click({ position: { x: 60, y: 60 } })
		await page.locator('dialog.gdb-game-sheet[open]').waitFor()
		await page.keyboard.press('Escape')
		await settled(page)
		const after = await page.evaluate(() => window.scrollY)
		expect(Math.abs(after - before) < 5, `it was at ${before}px and came back at ${after}px`)
	},
}

const failures = []
const environment = await startEnvironment({ build: !values['no-build'], games: 120, wishlist: 540 })
const capture = async (run) => {
	const [theme, width, language] = run.split(':')
	const { browser, page } = await openBrowser(environment, { width: Number(width), height: 780, theme, language })
	try {
		for (const name of values.only?.split(',') ?? Object.keys(SCREENS)) {
			const [path, action] = SCREENS[name]
			await page.goto('about:blank')
			await page.goto(`${environment.webUrl}/#${path}`)
			await page.waitForLoadState('networkidle')
			try {
				await action?.(page)
			} catch (error) {
				failures.push(`${name} ${run}: ${error.message.split('\n')[0]}`)
			}
			await page.waitForTimeout(400)
			await page.screenshot({ path: join(out, `${name}-${theme}-${width}-${language}.png`) })
			for (const problem of new Set(await page.evaluate(inspect))) failures.push(`${name} ${run}: ${problem}`)
		}
	} finally {
		await browser.close()
	}
}
const flows = async () => {
	const { browser, page } = await openBrowser(environment, { width: 393, height: 780, theme: 'dark', language: 'en' })
	page.setDefaultTimeout(8000)
	try {
		for (const [name, flow] of Object.entries(FLOWS)) {
			try {
				await flow(page)
				console.log(`ok    ${name}`)
			} catch (error) {
				failures.push(`${name}: ${error.message.split('\n')[0]}`)
				await page.screenshot({ path: join(out, `failed-${name.replaceAll(' ', '-')}.png`) })
			}
		}
	} finally {
		await browser.close()
	}
}
try {
	await Promise.all(values.runs.split(',').map(capture))
	// Apart, because the tasks change the data that is being captured.
	if (!values['skip-flows']) await flows()
} finally {
	await environment.close()
}
for (const failure of failures) console.log(`FAIL  ${failure}`)
console.log(failures.length ? `${failures.length} problems` : `No automatic problems. Now look at the captures: ${out}`)
process.exitCode = failures.length ? 1 : 0
