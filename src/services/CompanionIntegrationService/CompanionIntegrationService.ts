import { environment } from '@/environments'
import { customFetch } from '@/utils/customFetch'

export interface CompanionAuthorizationRequest {
	clientId: string
	redirectUri: string
	state: string
	codeChallenge: string
	codeChallengeMethod: string
	scope: string
	deviceName: string
}

export interface CompanionDevice {
	id: string
	deviceName: string
	createdAt: string
	lastUsedAt?: string | null
	expiresAt?: string | null
	revokedAt?: string | null
}

export const authorizeCompanion = (request: CompanionAuthorizationRequest, approved: boolean) =>
	customFetch<{ redirectUrl: string }>(environment.apiRoutes.companionIntegration.authorize, {
		method: 'POST',
		body: { ...request, approved },
	})

export const getCompanionDevices = () => customFetch<CompanionDevice[]>(environment.apiRoutes.companionIntegration.devices)

export const removeCompanionDevice = (id: string) => customFetch<void>(environment.apiRoutes.companionIntegration.device(id), { method: 'DELETE' })
