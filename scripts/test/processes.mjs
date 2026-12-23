// Child process helpers shared by the test runner and the isolated environment.
import { spawn, spawnSync } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const FRONT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const windows = process.platform === 'win32'

export function start(command, args, { cwd = FRONT, env = {}, log } = {}) {
	// npm and npx are .cmd files on Windows and need a shell.
	const shell = windows && (command === 'npm' || command === 'npx')
	const environment = { ...process.env, ...env }
	// Set by VS Code and similar hosts; it breaks Cypress.
	delete environment.ELECTRON_RUN_AS_NODE
	const child = shell
		? spawn([command, ...args.map((arg) => (/[\s&|^<>]/.test(arg) ? `"${arg}"` : arg))].join(' '), { cwd, env: environment, shell })
		: spawn(command, args, { cwd, env: environment, detached: !windows })
	child.output = ''
	const file = log && createWriteStream(log)
	for (const stream of [child.stdout, child.stderr])
		stream.on('data', (chunk) => {
			child.output += chunk
			file?.write(chunk)
		})
	child.done = new Promise((done) => {
		child.on('error', (error) => done({ code: 1, error }))
		child.on('close', (code) => {
			file?.end()
			done({ code })
		})
	})
	return child
}

export async function stop(child) {
	if (child.exitCode !== null || child.signalCode !== null) return
	if (windows) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
	else process.kill(-child.pid, 'SIGTERM')
	await child.done
}

/** Runs to completion with a time limit; throws with the tail of the output. */
export async function run(command, args, { label = command, timeoutMs = 600_000, ...options } = {}) {
	const child = start(command, args, options)
	const timer = setTimeout(() => {
		child.output += `\n${label}: time limit of ${timeoutMs / 1000} s exceeded`
		void stop(child)
	}, timeoutMs)
	const started = Date.now()
	const { code } = await child.done
	clearTimeout(timer)
	const seconds = (Date.now() - started) / 1000
	if (code !== 0) throw Object.assign(new Error(`${label} failed (${code})\n${child.output.slice(-4000)}`), { seconds, output: child.output })
	return { seconds, output: child.output }
}

export function freePort() {
	return new Promise((done, fail) => {
		const server = createServer()
		server.on('error', fail)
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address()
			server.close(() => done(port))
		})
	})
}

export async function waitFor(url, child, timeoutMs = 60_000) {
	const limit = Date.now() + timeoutMs
	while (Date.now() < limit) {
		if (child.exitCode !== null) throw new Error(`Process exited before ${url} answered\n${child.output.slice(-4000)}`)
		try {
			if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return
		} catch {
			// Not listening yet.
		}
		await new Promise((done) => setTimeout(done, 200))
	}
	throw new Error(`${url} did not answer within ${timeoutMs / 1000} s`)
}
