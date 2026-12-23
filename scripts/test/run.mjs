#!/usr/bin/env node
// npm run test:all    every check of both repositories, in parallel
// npm run test:quick  only what the uncommitted changes can affect
//
// Options: --since <ref> (quick: compare with a commit instead of HEAD), --report <file>.
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { constants, setPriority, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { FRONT, freePort, run, start, stop, waitFor } from './processes.mjs'

const API = resolve(FRONT, '../GamesDatabase.Api')
const API_PROJECT = 'tests/GamesDatabase.Api.Tests/GamesDatabase.Api.Tests.csproj'
// Sized for 16 threads: these, plus Vitest's workers, run at the same time.
const CYPRESS_SHARDS = 3
const API_SHARDS = 3
const VITEST_WORKERS = 6

const { values, positionals } = parseArgs({ allowPositionals: true, options: { since: { type: 'string' }, report: { type: 'string' } } })
const mode = positionals[0] ?? 'quick'
const temp = mkdtempSync(join(tmpdir(), 'gdb-tests-'))
const cache = join(FRONT, '.tmp')
const timingsFile = join(cache, 'test-timings.json')
const timings = existsSync(timingsFile) ? JSON.parse(readFileSync(timingsFile, 'utf8')) : {}
const steps = []
const counts = {}
const started = Date.now()

// Children inherit it, so the PC stays usable during a full run.
setPriority(constants.priority.PRIORITY_BELOW_NORMAL)

async function step(name, work) {
	const begin = Date.now()
	try {
		const detail = await work()
		steps.push({ name, ok: true, seconds: (Date.now() - begin) / 1000, detail })
	} catch (error) {
		steps.push({ name, ok: false, seconds: (Date.now() - begin) / 1000, detail: error.message })
	}
	const last = steps.at(-1)
	console.log(`${last.ok ? 'ok  ' : 'FAIL'} ${name.padEnd(10)} ${last.seconds.toFixed(1).padStart(6)} s  ${last.ok ? (last.detail ?? '') : ''}`)
	return last.ok
}

/** Longest first into the least loaded group; unknown items count as average. */
function split(items, groups, known) {
	const values = items.map((item) => known[item]).filter(Boolean)
	const average = values.reduce((sum, value) => sum + value, 0) / (values.length || 1) || 1
	const result = Array.from({ length: groups }, () => ({ load: 0, items: [] }))
	for (const item of [...items].sort((a, b) => (known[b] ?? average) - (known[a] ?? average))) {
		const target = result.reduce((low, group) => (group.load < low.load ? group : low))
		target.items.push(item)
		target.load += known[item] ?? average
	}
	return result.map((group) => group.items).filter((group) => group.length)
}

const npx = (args, options) => run('npx', args, { cwd: FRONT, label: args[0], ...options })
const npmScript = (name) => run('npm', ['run', name], { cwd: FRONT, label: name })

async function vitest(args) {
	const report = join(temp, 'vitest.json')
	await npx(['vitest', ...args, '--reporter=dot', '--reporter=json', `--outputFile=${report}`, '--passWithNoTests'])
	const result = JSON.parse(readFileSync(report, 'utf8'))
	counts.vitest = result.numPassedTests
	return `${result.numPassedTests}/${result.numTotalTests}`
}

async function apiTests() {
	await run('dotnet', ['build', API_PROJECT, '--nologo', '-v', 'q'], { cwd: API, label: 'api build' })
	const directory = join(API, 'tests/GamesDatabase.Api.Tests')
	const classes = readdirSync(directory)
		.filter((file) => file.endsWith('.cs'))
		.flatMap((file) => {
			const source = readFileSync(join(directory, file), 'utf8')
			return /\[(Fact|Theory)\b/.test(source) ? [...source.matchAll(/^public (?:sealed )?(?:partial )?class (\w+)/gm)].map((match) => match[1]) : []
		})
	const list = await run('dotnet', ['test', API_PROJECT, '--no-build', '--list-tests'], { cwd: API, label: 'api list' })
	const expected = list.output.split(/\r?\n/).filter((line) => /^\s{4}\S/.test(line)).length
	const known = timings.api ?? {}
	const shards = await Promise.allSettled(
		split([...new Set(classes)], API_SHARDS, known).map(async (group, index) => {
			const filter = group.map((name) => `FullyQualifiedName~GamesDatabase.Api.Tests.${name}.`).join('|')
			await run('dotnet', ['test', API_PROJECT, '--no-build', '--filter', filter, '--logger', `trx;LogFileName=shard${index}.trx`, '--results-directory', temp], { cwd: API, label: `api shard ${index + 1}`, env: { TEMP: temp, TMP: temp } })
			return readFileSync(join(temp, `shard${index}.trx`), 'utf8')
		}),
	)
	const broken = shards.find((shard) => shard.status === 'rejected')
	if (broken) throw broken.reason
	const results = shards.map((shard) => shard.value)
	const durations = {}
	let passed = 0
	for (const trx of results)
		for (const [, name, duration] of trx.matchAll(/<UnitTestResult [^>]*?testName="([^"(]+)[^>]*?duration="([\d:.]+)"[^>]*?outcome="Passed"/g)) {
			const type = name.split('.').at(-2)
			const [hours, minutes, seconds] = duration.split(':').map(Number)
			durations[type] = (durations[type] ?? 0) + hours * 3600 + minutes * 60 + seconds
			passed++
		}
	timings.api = durations
	counts.api = passed
	// A class missed by the shards would otherwise pass silently.
	if (passed !== expected) throw new Error(`Api shards ran ${passed} of ${expected} listed tests`)
	return `${passed}/${expected}`
}

async function cypressTests(specs) {
	const web = join(temp, 'web')
	cpSync(join(FRONT, 'dist'), web, { recursive: true })
	// Nonexistent loopback API: a missing intercept cannot reach the real domain.
	writeFileSync(join(web, 'env-config.js'), "window.ENV = { VITE_API_URL: 'http://127.0.0.1:59999/api' }\n")
	const port = await freePort()
	const url = `http://127.0.0.1:${port}`
	const server = start(process.execPath, [join(FRONT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', web, '--host', '127.0.0.1', '--port', String(port), '--strictPort'])
	try {
		await waitFor(url, server)
		const groups = split(specs, Math.min(CYPRESS_SHARDS, specs.length), timings.cypress ?? {})
		const outcomes = await Promise.allSettled(
			groups.map((group, index) => run(process.execPath, [join(FRONT, 'scripts/test/cypress-shard.mjs'), url, join(temp, `cypress${index}.json`), ...group.map((spec) => `cypress/e2e/${spec}`)], { cwd: FRONT, label: `cypress shard ${index + 1}` })),
		)
		const runs = groups.flatMap((_, index) => (existsSync(join(temp, `cypress${index}.json`)) ? JSON.parse(readFileSync(join(temp, `cypress${index}.json`), 'utf8')) : []))
		const tests = runs.flatMap((spec) => spec.tests.map((test) => ({ ...test, spec: spec.spec })))
		counts.cypress = tests.filter((test) => test.state === 'passed').length
		counts.cypressSpecs = Object.fromEntries(runs.map((spec) => [spec.spec, Math.round(spec.ms / 100) / 10]))
		counts.cypressSlowest = [...tests].sort((a, b) => b.ms - a.ms).slice(0, 10).map((test) => `${(test.ms / 1000).toFixed(1)} s  ${test.spec} > ${test.title}`)
		timings.cypress = { ...timings.cypress, ...Object.fromEntries(runs.map((spec) => [spec.spec, spec.ms / 1000])) }
		const failed = tests.filter((test) => test.state !== 'passed')
		if (failed.length || outcomes.some((outcome) => outcome.status === 'rejected')) {
			const reasons = failed.map((test) => `${test.spec} > ${test.title} [${test.state}] ${(test.error ?? '').split('\n')[0]}`)
			throw new Error(reasons.join('\n') || outcomes.find((outcome) => outcome.status === 'rejected').reason.message)
		}
		return `${counts.cypress}/${tests.length}`
	} finally {
		await stop(server)
	}
}

const allSpecs = () => readdirSync(join(FRONT, 'cypress/e2e')).filter((file) => /\.cy\.tsx?$/.test(file))

function changed(repository) {
	const git = (...args) => execFileSync('git', ['-C', repository, ...args], { encoding: 'utf8' }).split('\n').filter(Boolean)
	const files = [...git('diff', '--name-only', values.since ?? 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')]
	return [...new Set(files)].filter((file) => existsSync(join(repository, file)) || !/\.(ts|tsx|cs)$/.test(file))
}

try {
	mkdirSync(cache, { recursive: true })
	if (mode === 'all') {
		const build = step('build', async () => void (await npmScript('build')))
		await Promise.all([
			build.then((ok) => ok && step('cypress', () => cypressTests(allSpecs()))),
			step('vitest', () => vitest(['run', `--maxWorkers=${VITEST_WORKERS}`])),
			step('lint', async () => void (await npmScript('lint'))),
			step('i18n', async () => void (await npmScript('test:i18n'))),
			step('contrast', async () => void (await npmScript('test:ui-contrast'))),
			step('api', apiTests),
		])
	} else if (mode === 'quick') {
		const front = changed(FRONT)
		const api = existsSync(API) ? changed(API) : []
		const code = front.filter((file) => /^src\/.*\.(ts|tsx)$/.test(file))
		const everything = front.some((file) => /^(package(-lock)?\.json|vite(st)?\.config\.ts|tsconfig.*\.json|src\/test\/)/.test(file))
		const lintable = front.filter((file) => /\.(ts|tsx)$/.test(file) && !file.startsWith('cypress/'))
		const specs = front.filter((file) => file.startsWith('cypress/e2e/')).map((file) => file.slice('cypress/e2e/'.length))
		const jobs = []
		// Windows rejects very long command lines, so a large change set checks everything.
		const huge = code.length > 100 || lintable.length > 100
		if (code.length || everything) jobs.push(step('types', async () => void (await npx(['tsc', '-b']))))
		if (huge) jobs.push(step('lint', async () => void (await npmScript('lint'))))
		else if (lintable.length) jobs.push(step('lint', async () => void (await npx(['eslint', '--no-warn-ignored', ...lintable]))))
		if (everything || huge) jobs.push(step('vitest', () => vitest(['run'])))
		else if (code.length) jobs.push(step('vitest', () => vitest(['related', '--run', ...code])))
		if (front.some((file) => file.startsWith('src/i18n/'))) jobs.push(step('i18n', async () => void (await npmScript('test:i18n'))))
		if (front.some((file) => file.endsWith('.scss'))) jobs.push(step('contrast', async () => void (await npmScript('test:ui-contrast'))))
		if (specs.length) jobs.push(step('build', async () => void (await npmScript('build'))).then((ok) => ok && step('cypress', () => cypressTests(specs))))
		if (api.some((file) => /\.(cs|csproj|json)$/.test(file))) jobs.push(step('api', apiTests))
		if (!jobs.length) console.log('Nothing affected.')
		await Promise.all(jobs)
	} else throw new Error(`Unknown mode ${mode}: use all or quick`)
} finally {
	writeFileSync(timingsFile, JSON.stringify(timings, null, '\t'))
	const seconds = (Date.now() - started) / 1000
	const failed = steps.filter((item) => !item.ok)
	for (const item of failed) console.log(`\n--- ${item.name}\n${item.detail}`)
	console.log(`\n${failed.length ? `${failed.length} FAILED` : 'All passed'} in ${seconds.toFixed(1)} s`)
	if (values.report) writeFileSync(resolve(values.report), JSON.stringify({ seconds, steps, counts }, null, '\t'))
	rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
	process.exitCode = failed.length ? 1 : 0
}
