import { beforeEach, describe, expect, it } from 'vitest'
import { integrationReturnTo, saveIntegrationReturn, takeIntegrationReturn } from './integrationReturn'

describe('integration login return allowlist', () => {
	beforeEach(() => sessionStorage.clear())
	it.each(['/integrations/household/authorize?state=fixture', '/integrations/companion/authorize?state=fixture&device_name=PC',
		'/integrations/companion/authorize?scope=sessions.write%20catalog.match.read%20games.create'])('preserves %s for Steam', (url) => {
		saveIntegrationReturn(url)
		expect(takeIntegrationReturn()).toBe(url)
		expect(takeIntegrationReturn()).toBeNull()
	})
	it.each(['/integrations/household/authorize-evil?state=x', '/integrations/companion/authorize-evil?state=x',
		'https://evil.invalid/', '//evil.invalid/', '/integrations/companion/authorize?code_verifier=secret',
		'/integrations/companion/authorize?state=a&state=b', '/integrations/companion/authorize?state=x#fragment'])('rejects %s', (url) => {
		expect(integrationReturnTo(url)).toBeNull()
		saveIntegrationReturn(url)
		expect(takeIntegrationReturn()).toBeNull()
	})
})
