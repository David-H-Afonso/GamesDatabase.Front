export const companionConsentPath = '/integrations/companion/authorize'
const householdConsentPath = '/integrations/household/authorize'
const householdKey = 'householdAuthorizationReturnTo'
const companionKey = 'companionAuthorizationReturnTo'
const companionParameters = new Set(['client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'scope', 'device_name'])

// Never carry unknown parameters (such as a verifier or a token) through login.
export function safeCompanionReturn(pathname: string, search: string): string {
	if (pathname !== companionConsentPath) return pathname + search
	const params = new URLSearchParams(search)
	for (const [key] of params) {
		if (!companionParameters.has(key) || params.getAll(key).length !== 1) return companionConsentPath
	}
	return pathname + search
}

export function integrationReturnTo(value: string | null): string | null {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('#') || value.includes('\\')) return null
	const question = value.indexOf('?')
	const pathname = question < 0 ? value : value.slice(0, question)
	const search = question < 0 ? '' : value.slice(question)
	if (pathname === householdConsentPath) return value
	if (pathname === companionConsentPath) {
		const safe = safeCompanionReturn(pathname, search)
		return safe === value ? safe : null
	}
	return null
}

export function saveIntegrationReturn(value: string): void {
	sessionStorage.removeItem(householdKey)
	sessionStorage.removeItem(companionKey)
	const safe = integrationReturnTo(value)
	if (!safe) return
	sessionStorage.setItem(safe.split('?')[0] === companionConsentPath ? companionKey : householdKey, safe)
}

export function takeIntegrationReturn(): string | null {
	const companion = sessionStorage.getItem(companionKey)
	const household = sessionStorage.getItem(householdKey)
	sessionStorage.removeItem(companionKey)
	sessionStorage.removeItem(householdKey)
	return integrationReturnTo(companion) ?? integrationReturnTo(household)
}
