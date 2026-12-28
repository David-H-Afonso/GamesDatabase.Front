#!/usr/bin/env node
// Isolated local environment: temporary API and database, synthetic data and a
// production build that can only reach that API. Ctrl+C removes everything.
//
//   node scripts/dev/isolated-env.mjs [--games 60] [--wishlist 24] [--journal WAL|DELETE] [--api <repo>] [--no-build]
import { randomBytes, randomUUID } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { FRONT, freePort, run, start, stop, waitFor } from '../test/processes.mjs'
import { seed } from './seed.mjs'
import { seedReplays } from './replays.mjs'
import { seedWishlist } from './wishlist.mjs'

export async function startEnvironment({ games = 60, wishlist = 24, journal = 'WAL', api = resolve(FRONT, '../GamesDatabase.Api'), build = true, storage = false } = {}) {
	const root = mkdtempSync(join(tmpdir(), 'gdb-isolated-'))
	const processes = []
	const close = async () => {
		await Promise.all(processes.map(stop))
		rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
	}
	try {
		const [apiPort, webPort] = [await freePort(), await freePort()]
		const apiUrl = `http://127.0.0.1:${apiPort}`
		const webUrl = `http://127.0.0.1:${webPort}`

		const bin = join(root, 'api')
		await run('dotnet', ['build', join(api, 'GamesDatabase.Api.csproj'), '-c', 'Release', '-o', bin, '--nologo', '-v', 'q'], { label: 'api build' })
		processes.push(start('dotnet', [join(bin, 'GamesDatabase.Api.dll')], {
			cwd: bin,
			log: join(root, 'api.log'),
			env: {
				ASPNETCORE_ENVIRONMENT: 'Development',
				ASPNETCORE_URLS: apiUrl,
				// Synthetic data must never reach Steam or any other provider.
				HTTP_PROXY: 'http://127.0.0.1:9',
				HTTPS_PROXY: 'http://127.0.0.1:9',
				NO_PROXY: '127.0.0.1,localhost',
				LocalDevelopment__SkipEnvironmentFile: 'true',
				LocalDevelopment__DisableScheduledBackups: 'true',
				GAMESDATABASE_DB_PATH: join(root, 'synthetic.db'),
				DatabaseSettings__JournalMode: journal,
				DataExportOptions__ExportPath: join(root, 'exports'),
				// With storage, copies and their review work against a temporary folder.
				NetworkSync__Enabled: String(storage),
				...(storage ? { NetworkSync__NetworkPath: join(root, 'storage') } : {}),
				Wishlist__ArchivedCatalog__Enabled: 'false',
				JWT_SECRET_KEY: randomBytes(48).toString('base64'),
				HOUSEHOLD_REDIRECT_URIS: 'https://household.invalid/callback',
			},
		}))
		await waitFor(`${apiUrl}/api/users/setup-status`, processes[0])

		const web = join(root, 'web')
		if (build) await run('npm', ['run', 'build'], { cwd: FRONT, label: 'front build', env: { VITE_API_URL: `${apiUrl}/api` } })
		if (!existsSync(join(FRONT, 'dist/index.html'))) throw new Error('dist/ is missing: run without --no-build')
		cpSync(join(FRONT, 'dist'), web, { recursive: true })
		// The committed env-config.js points to the real domain.
		writeFileSync(join(web, 'env-config.js'), `window.ENV = { VITE_API_URL: '${apiUrl}/api' }\n`)
		processes.push(start(process.execPath, [join(FRONT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', web, '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], {
			cwd: FRONT,
			log: join(root, 'web.log'),
			env: { VITE_API_URL: apiUrl },
		}))
		await waitFor(webUrl, processes[1])

		const data = await seed({ api: `${apiUrl}/api`, web: webUrl, games, uuid: randomUUID })
		seedWishlist(join(root, 'synthetic.db'), { count: wishlist })
		seedReplays(join(root, 'synthetic.db'))
		return { root, apiUrl, webUrl, data, close }
	} catch (error) {
		await close()
		throw error
	}
}

if (import.meta.main) {
	const { values } = parseArgs({ options: { games: { type: 'string' }, wishlist: { type: 'string' }, journal: { type: 'string' }, api: { type: 'string' }, 'no-build': { type: 'boolean' } } })
	const environment = await startEnvironment({ games: values.games ? Number(values.games) : undefined, wishlist: values.wishlist ? Number(values.wishlist) : undefined, journal: values.journal, api: values.api, build: !values['no-build'] })
	console.log(`Web  ${environment.webUrl}\nAPI  ${environment.apiUrl}\nUser Admin (no password)\nData ${environment.root}\nCtrl+C stops and deletes everything.`)
	for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => environment.close().then(() => process.exit(0)))
}
