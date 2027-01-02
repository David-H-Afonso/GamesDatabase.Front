import { fireEvent, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { server } from '@/test/mocks/server'
import { createGame } from '@/test/factories'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { GameSessionsTab } from '@/components/elements/GameDetails/GameSessionsTab'
import CollectionStatistics from './CollectionStatistics'

;(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'Europe/Madrid'
const auth = { user: { id: 1, username: 'Test', role: 'Standard' }, token: 'fixture', refreshToken: null, isAuthenticated: true, loading: false, error: null } as const
const render = (ui: React.ReactElement, route = '/') => renderWithProviders(ui, { preloadedState: { auth }, route })
const api = 'https://localhost:7245/api'
const record = (source: string, startUtc = '2026-12-01T21:10:00Z', endUtc: string | null = '2026-12-01T23:35:00Z') => ({ source, startUtc, endUtc, seconds: 8700 })
const session = { startUtc: '2026-12-01T21:10:00Z', endUtc: '2026-12-01T23:35:00Z', seconds: 8700, records: [record('steam'), record('playnite')] }
const game = createGame({ id: 42, name: 'Synthetic game' })
const monthResult = {
	totalSeconds: 8700,
	playedDays: 1,
	sessionCount: 1,
	longest: { gameId: 42, gameName: game.name, startUtc: session.startUtc, seconds: 8700 },
	firstMonth: '2026-11',
	days: [
		{ day: '2026-12-01', seconds: 8700 },
		{ day: '2026-12-02', seconds: 0 },
	],
	games: [{ game, seconds: 8700, sessions: 1 }],
}

describe('play sessions', () => {
	beforeEach(async () => {
		await i18n.changeLanguage('es')
	})

	it('groups local start months, handles midnight, expands sources and shows open records', async () => {
		server.use(
			http.get(`${api}/games/:id/play-sessions`, () =>
				HttpResponse.json({
					totalSeconds: 8700,
					sessions: [session, { startUtc: '2026-11-30T12:00:00Z', endUtc: null, seconds: 0, records: [record('steam-shortcut', '2026-11-30T12:00:00Z', null)] }],
				})
			)
		)
		render(<GameSessionsTab gameId={42} />)
		expect(await screen.findByText('22:10 – 00:35')).toBeInTheDocument()
		expect(screen.getByText(/diciembre de 2026/i)).toBeInTheDocument()
		expect(screen.getByText(/noviembre de 2026/i)).toBeInTheDocument()
		fireEvent.click(screen.getByText('Visto por Steam y Playnite, contado una vez'))
		expect(screen.getByText('Steam, 22:10 – 00:35')).toBeVisible()
		expect(screen.getByText(/Sin hora de fin/)).toBeInTheDocument()
		expect(screen.getByText('Acceso directo de Steam')).toBeInTheDocument()
	})

	it('loads more without changing the full month total', async () => {
		const sessions = Array.from({ length: 51 }, (_, index) => ({
			...session,
			startUtc: `2026-12-01T${String(index % 20).padStart(2, '0')}:00:00Z`,
			seconds: 60,
			records: [record('steam')],
		}))
		server.use(http.get(`${api}/games/:id/play-sessions`, () => HttpResponse.json({ totalSeconds: 3060, sessions })))
		render(<GameSessionsTab gameId={42} />)
		const month = await screen.findByRole('heading', { name: /diciembre de 2026/i })
		expect(month).toHaveTextContent('51 min')
		fireEvent.click(screen.getByRole('button', { name: i18n.t('entryflows.playSessions.more') }))
		expect(month).toHaveTextContent('51 min')
		expect(screen.queryByRole('button', { name: i18n.t('entryflows.playSessions.more') })).not.toBeInTheDocument()
	})

	it.each(['es', 'en'])('shows empty and retries a failed request in %s', async (language) => {
		await i18n.changeLanguage(language)
		let calls = 0
		server.use(http.get(`${api}/games/:id/play-sessions`, () => (++calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json({ totalSeconds: 0, sessions: [] }))))
		render(<GameSessionsTab gameId={42} />)
		fireEvent.click(await screen.findByRole('button', { name: i18n.t('gallery.common.retry') }))
		expect(await screen.findByText(i18n.t('entryflows.playSessions.empty'))).toBeInTheDocument()
	})

	it('uses December without a month for an earlier year, navigates with limits and opens a game independently of general statistics', async () => {
		const requests: string[] = []
		server.use(
			http.get(`${api}/collection/statistics`, () => new HttpResponse(null, { status: 500 })),
			http.get(`${api}/collection/play-sessions`, ({ request }) => {
				const url = new URL(request.url)
				requests.push(`${url.searchParams.get('year')}-${url.searchParams.get('month')}-${url.searchParams.get('timeZone')}`)
				return HttpResponse.json(monthResult)
			})
		)
		render(<CollectionStatistics />, '/statistics?tab=sessions&year=2026')
		expect(await screen.findByRole('heading', { name: /diciembre de 2026/i })).toBeInTheDocument()
		expect(requests[0]).toBe('2026-12-Europe/Madrid')
		expect(screen.queryByText(i18n.t('gallery.common.loadError'))).not.toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: /Synthetic game/ }))
		expect(await screen.findByRole('dialog')).toBeInTheDocument()
	})

	it('disables the earliest month and retries statistics failures', async () => {
		let calls = 0
		server.use(http.get(`${api}/collection/play-sessions`, () => (++calls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(monthResult))))
		render(<CollectionStatistics />, '/statistics?tab=sessions&year=2026&month=11')
		fireEvent.click(await screen.findByRole('button', { name: i18n.t('gallery.common.retry') }))
		expect(await screen.findByRole('button', { name: 'Mes anterior' })).toBeDisabled()
		const days = screen.getByText('Ver el tiempo de cada día').closest('details')!
		expect(within(days).getByText(/1 dic 2026/)).toBeInTheDocument()
		expect(within(days).getAllByRole('listitem', { hidden: true })).toHaveLength(1)
		fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
		expect(await screen.findByRole('heading', { name: /diciembre de 2026/i })).toBeInTheDocument()
	})

	it('defaults to the current local month and prevents navigating into the future', async () => {
		const now = new Date()
		let requested = ''
		server.use(
			http.get(`${api}/collection/play-sessions`, ({ request }) => {
				const query = new URL(request.url).searchParams
				requested = `${query.get('year')}-${query.get('month')}`
				return HttpResponse.json({ ...monthResult, firstMonth: '1900-01' })
			})
		)
		render(<CollectionStatistics />, '/statistics?tab=sessions')
		await screen.findByText('Synthetic game', { selector: 'strong' })
		expect(requested).toBe(`${now.getFullYear()}-${now.getMonth() + 1}`)
		expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled()
	})

	it('shows empty library and month states in English', async () => {
		await i18n.changeLanguage('en')
		let firstMonth: string | null = null
		server.use(http.get(`${api}/collection/play-sessions`, () => HttpResponse.json({ ...monthResult, firstMonth, sessionCount: 0, games: [] })))
		const view = render(<CollectionStatistics />, '/statistics?tab=sessions&year=2026&month=12')
		expect(await screen.findByText(i18n.t('entryflows.playSessions.empty'))).toBeInTheDocument()
		view.unmount()
		firstMonth = '2026-01'
		render(<CollectionStatistics />, '/statistics?tab=sessions&year=2026&month=12')
		expect(await screen.findByText('No sessions this month.')).toBeInTheDocument()
	})

	it('loads more games in the monthly ranking', async () => {
		const games = Array.from({ length: 13 }, (_, index) => ({ game: createGame({ id: 100 + index, name: `Game ${index + 1}` }), seconds: 60, sessions: 2 }))
		server.use(http.get(`${api}/collection/play-sessions`, () => HttpResponse.json({ ...monthResult, games })))
		render(<CollectionStatistics />, '/statistics?tab=sessions&year=2026&month=12')
		expect(await screen.findByText('Game 12', { selector: 'strong' })).toBeInTheDocument()
		expect(screen.queryByText('Game 13')).not.toBeInTheDocument()
		fireEvent.click(screen.getByRole('button', { name: i18n.t('gallery.labels.loadMore') }))
		expect(screen.getByText('Game 13', { selector: 'strong' })).toBeInTheDocument()
		expect(screen.getAllByText('2 sesiones')).toHaveLength(13)
	})
})
