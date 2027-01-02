import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Routes, useLocation } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import i18n from '@/i18n'
import { server } from '@/test/mocks/server'
import { createTestStore } from '@/test/utils/createTestStore'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { initCustomFetch } from '@/utils/customFetch'
import { forceLogout, setRefreshedTokens } from '@/store/features/auth/authSlice'
import { ProtectedRoute } from '@/components/Auth/ProtectedRoute'
import { Login } from '@/components/Auth/Login'
import { CompanionConsent } from './CompanionConsent'

vi.mock('@/navigation/router', () => ({ router: { navigate: vi.fn() } }))
const endpoint = 'https://localhost:7245/api/integrations/companion/v1/authorize'
const callback = 'http://127.0.0.1:49152/oauth/callback'
const params = new URLSearchParams({ client_id: 'gdb-companion', redirect_uri: callback, state: 'fixture-state',
	code_challenge: 'A'.repeat(43), code_challenge_method: 'S256', scope: 'sessions.write catalog.match.read games.create', device_name: 'Fixture PC' })
const route = `/integrations/companion/authorize?${params}`
const labels = {
	en: { approve: 'Allow connection', deny: 'Deny', device: 'PC requesting access:', write: 'Send play sessions', read: 'Read play sessions', catalog: 'Match games', create: 'Create games', createDescription: 'Allow this PC to add a missing game to your library, only when you ask for it in the program.' },
	es: { approve: 'Permitir conexión', deny: 'Denegar', device: 'PC que solicita acceso:', write: 'Enviar sesiones de juego', read: 'Leer sesiones de juego', catalog: 'Identificar juegos', create: 'Crear juegos', createDescription: 'Permitir a este PC añadir a tu biblioteca un juego que falta, solo cuando tú lo pidas en el programa.' },
}
const LocationProbe = () => {
	const location = useLocation()
	return <output data-testid='location'>{location.pathname}{location.search}</output>
}
function renderConsent(url = route, authenticated = true) {
	const store = createTestStore(authenticated ? { auth: {
		isAuthenticated: true, user: { id: 7, username: 'Fixture User', role: 'Standard' }, token: 'fixture-jwt',
		refreshToken: null, loading: false, error: null,
	} } as any : undefined)
	initCustomFetch(store, { purge: vi.fn().mockResolvedValue(undefined) }, forceLogout, setRefreshedTokens)
	const onRedirect = vi.fn()
	return { onRedirect, ...renderWithProviders(<Routes>
		<Route path='/integrations/companion/authorize' element={<ProtectedRoute><CompanionConsent onRedirect={onRedirect} /></ProtectedRoute>} />
		<Route path='*' element={<LocationProbe />} />
	</Routes>, { store, route: url }) }
}

describe.each(['en', 'es'] as const)('Companion consent (%s)', (language) => {
	beforeEach(async () => { await i18n.changeLanguage(language) })

	it('shows this account, device and exactly the requested permissions without automatic approval', () => {
		renderConsent()
		expect(screen.getByText('Fixture PC')).toBeInTheDocument()
		expect(screen.getByText('Fixture User')).toBeInTheDocument()
		for (const text of [labels[language].write, labels[language].catalog, labels[language].create, labels[language].createDescription]) expect(screen.getByText(text)).toBeInTheDocument()
		expect(screen.getAllByRole('listitem')).toHaveLength(3)
		expect(screen.queryByText(labels[language].read)).not.toBeInTheDocument()
		expect(screen.queryByText('fixture-jwt')).not.toBeInTheDocument()
	})

	it('also displays the optional sessions read permission when requested', () => {
		const requested = new URLSearchParams(params)
		requested.set('scope', 'sessions.write sessions.read catalog.match.read games.create')
		renderConsent(`/integrations/companion/authorize?${requested}`)
		expect(screen.getByText(labels[language].read)).toBeInTheDocument()
		expect(screen.getAllByRole('listitem')).toHaveLength(4)
	})

	it.each([true, false])('sends an explicit decision %s and follows the exact matching callback', async (approved) => {
		let submitted: any
		let header: string | null = null
		const result = `${callback}?${approved ? 'code=gdc2_fixture' : 'error=access_denied'}&state=fixture-state`
		server.use(http.post(endpoint, async ({ request }) => {
			header = request.headers.get('authorization')
			submitted = await request.json()
			return HttpResponse.json({ redirectUrl: result })
		}))
		const { onRedirect } = renderConsent()
		await userEvent.click(screen.getByRole('button', { name: approved ? labels[language].approve : labels[language].deny }))
		await waitFor(() => expect(onRedirect).toHaveBeenCalledWith(result))
		expect(header).toBe('Bearer fixture-jwt')
		expect(submitted).toEqual({ clientId: 'gdb-companion', redirectUri: callback, state: 'fixture-state',
			codeChallenge: 'A'.repeat(43), codeChallengeMethod: 'S256', scope: 'sessions.write catalog.match.read games.create', deviceName: 'Fixture PC', approved })
		expect(JSON.stringify(submitted)).not.toContain('fixture-jwt')
	})

	it.each([
		`${callback.replace('49152', '49153')}?code=fixture&state=fixture-state`,
		`https://example.invalid/oauth/callback?code=fixture&state=fixture-state`,
		`${callback}?code=fixture&state=wrong`,
		`${callback}?code=fixture&state=fixture-state&token=secret`,
		`${callback}?error=access_denied&state=fixture-state`,
		`${callback}?code=fixture&state=fixture-state#fragment`,
	])('does not navigate on unexpected API callback %s', async (redirectUrl) => {
		server.use(http.post(endpoint, () => HttpResponse.json({ redirectUrl })))
		const { onRedirect } = renderConsent()
		await userEvent.click(screen.getByRole('button', { name: labels[language].approve }))
		expect(await screen.findByRole('alert')).toBeInTheDocument()
		expect(onRedirect).not.toHaveBeenCalled()
	})

	it.each([404, 503])('shows an error without redirect on HTTP %s and restores keyboard focus', async (status) => {
		server.use(http.post(endpoint, () => HttpResponse.json({}, { status })))
		const { onRedirect } = renderConsent()
		const button = screen.getByRole('button', { name: labels[language].approve })
		button.focus()
		await userEvent.keyboard('{Enter}')
		expect(await screen.findByRole('alert')).toBeInTheDocument()
		await waitFor(() => expect(button).toHaveFocus())
		expect(button).toBeEnabled()
		expect(onRedirect).not.toHaveBeenCalled()
	})

	it.each([
		['redirect_uri', 'http://localhost:49152/oauth/callback'],
		['redirect_uri', 'http://127.0.0.1:65536/oauth/callback'],
		['redirect_uri', 'http://127.0.0.1:49152/oauth/callback\n'],
		['scope', 'games.read'],
		['scope', 'sessions.write sessions.write'],
		['scope', 'sessions.write catalog.match.read games.create games.create'],
		['code_challenge_method', 'plain'],
		['device_name', ''],
		['client_id', 'household'],
		['code_verifier', 'fixture-secret'],
	])('rejects invalid %s before the API', (name, value) => {
		const invalid = new URLSearchParams(params)
		invalid.set(name, value)
		const { onRedirect } = renderConsent(`/integrations/companion/authorize?${invalid}`)
		expect(screen.getByRole('alert')).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: labels[language].approve })).not.toBeInTheDocument()
		expect(onRedirect).not.toHaveBeenCalled()
	})

	it('retains the allowed request across the protected login guard only', () => {
		renderConsent(route, false)
		const destination = screen.getByTestId('location').textContent!
		expect(new URLSearchParams(destination.split('?')[1]).get('returnTo')).toBe(route)
	})

	it('does not carry unexpected secrets through the login URL', () => {
		renderConsent(`${route}&code_verifier=fixture-secret`, false)
		const destination = screen.getByTestId('location').textContent!
		expect(destination).not.toContain('fixture-secret')
		expect(new URLSearchParams(destination.split('?')[1]).get('returnTo')).toBe('/integrations/companion/authorize')
	})

	it('does not follow a response from the previous account', async () => {
		let release!: () => void
		const pending = new Promise<void>((resolve) => { release = resolve })
		server.use(http.post(endpoint, async () => { await pending; return HttpResponse.json({ redirectUrl: `${callback}?code=fixture&state=fixture-state` }) }))
		const { store, onRedirect } = renderConsent()
		await userEvent.click(screen.getByRole('button', { name: labels[language].approve }))
		act(() => { store.dispatch({ type: 'auth/login/fulfilled', payload: { userId: 8, username: 'Other fixture', role: 'Standard', token: 'other', refreshToken: null } }) })
		release()
		await waitFor(() => expect(screen.getByRole('button', { name: labels[language].approve })).toBeEnabled())
		expect(onRedirect).not.toHaveBeenCalled()
	})

	it('does not follow a response after the same account signs in with another session', async () => {
		let release!: () => void
		const pending = new Promise<void>((resolve) => { release = resolve })
		server.use(http.post(endpoint, async () => { await pending; return HttpResponse.json({ redirectUrl: `${callback}?code=fixture&state=fixture-state` }) }))
		const { store, onRedirect } = renderConsent()
		await userEvent.click(screen.getByRole('button', { name: labels[language].approve }))
		act(() => { store.dispatch({ type: 'auth/login/fulfilled', payload: { userId: 7, username: 'Fixture User', role: 'Standard', token: 'new-session', refreshToken: null } }) })
		release()
		await waitFor(() => expect(screen.getByRole('button', { name: labels[language].approve })).toBeEnabled())
		expect(onRedirect).not.toHaveBeenCalled()
	})
})

it('returns from a normal password login to the original Companion consent', async () => {
	await i18n.changeLanguage('en')
	server.use(
		http.get('https://localhost:7245/api/users/setup-status', () => HttpResponse.json({ defaultCredentialsAvailable: false })),
		http.post('https://localhost:7245/api/users/login', () => HttpResponse.json({ userId: 7, username: 'Fixture User', role: 'Standard', token: 'fixture-jwt', refreshToken: null })),
		http.get('https://localhost:7245/api/users/7', () => HttpResponse.json({ id: 7, username: 'Fixture User', role: 'Standard' }))
	)
	const store = createTestStore()
	initCustomFetch(store, { purge: vi.fn().mockResolvedValue(undefined) }, forceLogout, setRefreshedTokens)
	renderWithProviders(<Routes>
		<Route path='/login' element={<Login />} />
		<Route path='/integrations/companion/authorize' element={<ProtectedRoute><CompanionConsent onRedirect={vi.fn()} /></ProtectedRoute>} />
	</Routes>, { store, route })
	await userEvent.type(screen.getByLabelText(/username/i), 'Fixture User')
	await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
	expect(await screen.findByText('Fixture PC')).toBeInTheDocument()
	expect(screen.getByText('Fixture User')).toBeInTheDocument()
})
