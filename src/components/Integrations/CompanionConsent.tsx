import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { selectCurrentUser } from '@/store/features/auth/selector'
import { authorizeCompanion, type CompanionAuthorizationRequest } from '@/services/CompanionIntegrationService/CompanionIntegrationService'
import { companionConsentPath, safeCompanionReturn } from '@/components/Auth/integrationReturn'
import './HouseholdConsent.scss'
import './CompanionConsent.scss'

const scopes = {
	'sessions.write': 'write',
	'sessions.read': 'read',
	'catalog.match.read': 'catalog',
	'games.create': 'create',
} as const
type Scope = keyof typeof scopes
type Parsed = { request: CompanionAuthorizationRequest; scopes: Scope[] } | { error: string }

const parseRequest = (params: URLSearchParams, search: string): Parsed => {
	if (safeCompanionReturn(companionConsentPath, search) !== companionConsentPath + search) return { error: 'invalidRequest' }
	const clientId = params.get('client_id') ?? ''
	const redirectUri = params.get('redirect_uri') ?? ''
	const state = params.get('state') ?? ''
	const codeChallenge = params.get('code_challenge') ?? ''
	const codeChallengeMethod = params.get('code_challenge_method') ?? ''
	const scope = params.get('scope') ?? ''
	const deviceName = params.get('device_name') ?? ''
	if (clientId !== 'gdb-companion') return { error: 'invalidRequest' }
	if (!state.trim() || state.length > 512 || !deviceName.trim() || deviceName.length > 100) return { error: 'invalidRequest' }
	const match = /^http:\/\/127\.0\.0\.1:([1-9][0-9]{0,4})\/oauth\/callback$(?![\s\S])/.exec(redirectUri)
	if (!match || Number(match[1]) > 65535) return { error: 'invalidRedirect' }
	if (codeChallengeMethod !== 'S256' || !/^[A-Za-z0-9_-]{43}$(?![\s\S])/.test(codeChallenge)) return { error: 'invalidRequest' }
	const requested = scope.split(' ').filter(Boolean)
	if (scope.length > 128 || !requested.length || new Set(requested).size !== requested.length || requested.some((value) => !Object.hasOwn(scopes, value))) {
		return { error: 'unsupportedScope' }
	}
	return {
		request: { clientId, redirectUri, state, codeChallenge, codeChallengeMethod, scope, deviceName },
		scopes: requested as Scope[],
	}
}

// Accept only the exact requested callback and the API's documented decision shape.
const validResponse = (value: unknown, request: CompanionAuthorizationRequest, approved: boolean): value is string => {
	if (typeof value !== 'string' || !value.startsWith(`${request.redirectUri}?`) || value.includes('#')) return false
	const query = new URLSearchParams(value.slice(request.redirectUri.length + 1))
	const keys = [...query.keys()]
	if (keys.length !== 2 || query.getAll('state').length !== 1 || query.get('state') !== request.state) return false
	if (approved) {
		const code = query.get('code')
		return query.getAll('code').length === 1 && code !== null && /^[A-Za-z0-9_-]{1,128}$(?![\s\S])/.test(code)
	}
	return query.getAll('error').length === 1 && query.get('error') === 'access_denied'
}

export const CompanionConsent = ({ onRedirect }: { onRedirect?: (url: string) => void }) => {
	const { t } = useTranslation()
	const [params] = useSearchParams()
	const { search } = useLocation()
	const currentUser = useAppSelector(selectCurrentUser)
	const sessionToken = useAppSelector((state) => state.auth.token)
	const parsed = useMemo(() => parseRequest(params, search), [params, search])
	const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null)
	const [submitError, setSubmitError] = useState(false)
	const inFlight = useRef(false)
	const live = useRef({ userId: currentUser?.id, sessionToken, search, mounted: true })
	live.current = { ...live.current, userId: currentUser?.id, sessionToken, search }
	const failed = useRef<{ control: HTMLButtonElement; userId: number | undefined; sessionToken: string | null; search: string } | null>(null)
	useEffect(() => {
		live.current.mounted = true
		return () => { live.current.mounted = false }
	}, [])
	useLayoutEffect(() => {
		if (submitting !== null || !failed.current) return
		const recovery = failed.current
		failed.current = null
		if (recovery.userId !== currentUser?.id || recovery.sessionToken !== sessionToken || recovery.search !== search || !recovery.control.isConnected || recovery.control.disabled) return
		const active = document.activeElement
		if (!active || active === document.body || active === document.documentElement || active === recovery.control) recovery.control.focus()
	})

	const submit = async (approved: boolean, control: HTMLButtonElement) => {
		if (!('request' in parsed) || !currentUser || inFlight.current) return
		inFlight.current = true
		const request = parsed.request
		const recovery = { control, userId: currentUser.id, sessionToken, search }
		failed.current = null
		setSubmitting(approved ? 'approve' : 'deny')
		setSubmitError(false)
		try {
			const result = await authorizeCompanion(request, approved)
			if (!live.current.mounted || live.current.userId !== recovery.userId || live.current.sessionToken !== recovery.sessionToken || live.current.search !== recovery.search) return
			if (!validResponse(result?.redirectUrl, request, approved)) throw new Error('invalid_callback')
			if (onRedirect) onRedirect(result.redirectUrl)
			else window.location.assign(result.redirectUrl)
		} catch {
			if (live.current.mounted && live.current.userId === recovery.userId && live.current.sessionToken === recovery.sessionToken && live.current.search === recovery.search) {
				failed.current = recovery
				setSubmitError(true)
			}
		} finally {
			inFlight.current = false
			if (live.current.mounted) setSubmitting(null)
		}
	}

	return (
		<main className='household-consent companion-consent'>
			<section className='household-consent__card' aria-labelledby='companion-consent-title'>
				<div className='household-consent__brand' aria-hidden='true'><span>GD</span><i /><span>PC</span></div>
				{'error' in parsed ? (
					<div className='household-consent__invalid' role='alert'>
						<p className='household-consent__eyebrow'>{t('entryflows.companion.deniedEyebrow')}</p>
						<h1 id='companion-consent-title'>{t('entryflows.companion.invalidTitle')}</h1>
						<p>{t(`entryflows.companion.errors.${parsed.error}`)}</p>
						<p className='household-consent__note'>{t('entryflows.companion.restartNote')}</p>
					</div>
				) : (
					<>
						<header className='household-consent__header'>
							<p className='household-consent__eyebrow'>{t('entryflows.companion.eyebrow')}</p>
							<h1 id='companion-consent-title'>{t('entryflows.companion.title')}</h1>
							<p>{t('entryflows.companion.deviceLabel')} <strong className='companion-consent__device'>{parsed.request.deviceName}</strong></p>
							<p>{t('entryflows.companion.connectingAs')} <strong>{currentUser?.username}</strong>. {t('entryflows.companion.explanation')}</p>
						</header>
						<div className='household-consent__permissions'>
							<h2>{t('entryflows.companion.permissionsTitle')}</h2>
							<ul>{parsed.scopes.map((scope) => (
								<li key={scope}>
									<span className='household-consent__check' aria-hidden='true'>✓</span>
									<span><strong>{t(`entryflows.companion.scopes.${scopes[scope]}.title`)}</strong>
										<small>{t(`entryflows.companion.scopes.${scopes[scope]}.description`)}</small>
										<small><code>{scope}</code></small>
									</span>
								</li>
							))}</ul>
						</div>
						<div className='household-consent__security-note'><span aria-hidden='true'>◆</span><p>{t('entryflows.companion.securityNote')}</p></div>
						{submitError && <p className='household-consent__error' role='alert'>{t('entryflows.companion.submitFailed')}</p>}
						<div className='household-consent__actions'>
							<button type='button' className='household-consent__deny' onClick={(event) => void submit(false, event.currentTarget)} disabled={submitting !== null}>
								{submitting === 'deny' ? t('entryflows.companion.denying') : t('entryflows.companion.deny')}
							</button>
							<button type='button' className='household-consent__approve' onClick={(event) => void submit(true, event.currentTarget)} disabled={submitting !== null}>
								{submitting === 'approve' ? t('entryflows.companion.approving') : t('entryflows.companion.allow')}
							</button>
						</div>
					</>
				)}
			</section>
		</main>
	)
}
