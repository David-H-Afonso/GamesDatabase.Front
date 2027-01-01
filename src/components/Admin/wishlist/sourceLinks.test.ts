import { describe, expect, it } from 'vitest'
import type { SteamWishlistSourceLink } from '@/services/SteamService/SteamService'
import { httpsUrl, moduleLinks, validLinkHref } from './sourceLinks'

const link = (id: string, href: string, extra: Partial<SteamWishlistSourceLink> = {}): SteamWishlistSourceLink => ({
	id,
	labelEs: 'Descargar',
	labelEn: 'Download',
	href,
	...extra,
})

describe('source links', () => {
	it('accepts https and only the extra schemes the API allows', () => {
		expect(httpsUrl('https://example.test/page')).toBe('https://example.test/page')
		expect(httpsUrl('http://example.test/page')).toBeUndefined()
		expect(httpsUrl('javascript:alert(1)')).toBeUndefined()
		expect(httpsUrl('https://user:pass@example.test/')).toBeUndefined()
		expect(validLinkHref('https://example.test/page')).toBe(true)
		expect(validLinkHref('opaque://open/7')).toBe(false)
		expect(validLinkHref('opaque://open/7', ['https', 'opaque'])).toBe(true)
		expect(validLinkHref('steam://run/620', ['https', 'steam'])).toBe(true)
		expect(validLinkHref('steam://run/620')).toBe(false)
		expect(validLinkHref('http://example.test/page', ['https', 'opaque'])).toBe(false)
		expect(validLinkHref('javascript:alert(1)', ['https', 'opaque'])).toBe(false)
		expect(validLinkHref('file:///etc/passwd', ['https', 'opaque'])).toBe(false)
		expect(validLinkHref('data:text/plain,hello', ['https', 'opaque'])).toBe(false)
		expect(validLinkHref('https://example.test/a b')).toBe(false)
		expect(validLinkHref(`https://example.test/${'a'.repeat(2050)}`)).toBe(false)
	})

	it('keeps valid, unique links with the label and language of the page', () => {
		const links = [
			link('download', 'https://example.test/file', { labelEs: 'Descargar', labelEn: 'Download' }),
			link('open', 'opaque://open/7', { labelEs: 'Abrir', labelEn: 'Open' }),
			link('download', 'https://example.test/duplicate'),
			link('bad', 'javascript:alert(1)'),
			link('Bad', 'https://example.test/id'),
			link('blank', 'https://example.test/blank', { labelEs: '   ' }),
		]
		expect(moduleLinks(links, 'es')).toEqual([
			{ id: 'download', label: 'Descargar', href: 'https://example.test/file', scheme: 'https', external: true, opensApp: false },
		])
		expect(moduleLinks(links, 'es', ['https', 'opaque'])).toEqual([
			{ id: 'download', label: 'Descargar', href: 'https://example.test/file', scheme: 'https', external: true, opensApp: false },
			{ id: 'open', label: 'Abrir', href: 'opaque://open/7', scheme: 'opaque', external: false, opensApp: true },
		])
		expect(moduleLinks(links, 'en-ES', ['https', 'opaque']).map((entry) => entry.label)).toEqual(['Download', 'Open'])
	})

	it('drops the whole list when it has more links than allowed', () => {
		const many = Array.from({ length: 21 }, (_, index) => link(`link-${index}`, `opaque://open/${index}`))
		expect(moduleLinks(many, 'es', ['https', 'opaque'])).toEqual([])
		expect(moduleLinks(many.slice(0, 20), 'es', ['https', 'opaque'])).toHaveLength(20)
		expect(moduleLinks(undefined, 'es')).toEqual([])
	})
})
