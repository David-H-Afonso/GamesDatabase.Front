import { describe, expect, it } from 'vitest'
import type { SteamWishlistAnalysisItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { rowSummary } from './rowSummary'

const now = Date.parse('2026-06-30T00:00:00Z')
const price = (value: Partial<SteamWishlistPrice> = {}) =>
	({ status: 'ok', finalMinor: 2999, currency: 'EUR', isFree: false, discountPercent: 0, checkedAt: '2026-06-29T00:00:00Z', ...value }) as SteamWishlistPrice
const analysis = (value: object) => value as SteamWishlistAnalysisItem

describe('rowSummary', () => {
	it('shows nothing to act on for a game that was never looked up', () => {
		expect(rowSummary(undefined, undefined, now)).toMatchObject({ unchecked: true, price: undefined, shop: undefined, missing: undefined })
	})

	it('keeps unavailable, failed and free apart', () => {
		expect(rowSummary(price({ status: 'unavailable', finalMinor: undefined }), undefined, now).missing).toBe('unavailable')
		expect(rowSummary(price({ status: 'error', finalMinor: undefined }), undefined, now).missing).toBe('error')
		expect(rowSummary(price({ isFree: true, finalMinor: 0 }), undefined, now)).toMatchObject({ free: true, shop: 'steam', missing: undefined })
	})

	it('dates a Steam price only when it is no longer recent', () => {
		expect(rowSummary(price(), undefined, now).staleSince).toBeUndefined()
		expect(rowSummary(price({ checkedAt: '2026-05-01T00:00:00Z' }), undefined, now).staleSince).toBe('2026-05-01T00:00:00Z')
	})

	it('leads with the key shop price, and keeps the Steam one, when that is the recommendation', () => {
		const row = rowSummary(price(), analysis({ sources: { akp: { status: 'ok', finalMinor: 1450, currency: 'EUR', merchant: 'Keyhouse' }, fitgirl: { status: 'notFound' } } }), now)
		if (row.action !== 'keyshop') throw new Error(`expected a key shop recommendation, got ${row.action}`)
		expect(row).toMatchObject({ shop: 'key', merchant: 'Keyhouse', price: { minor: 1450 }, steamPrice: { minor: 2999 }, discount: 0 })
	})

	it('keeps the other prices and the repack next to the headline price', () => {
		const magnet = `magnet:?xt=urn:btih:${'a'.repeat(40)}`
		const sources = {
			akp: { status: 'ok', finalMinor: 3100, currency: 'EUR' },
			fitgirl: { status: 'ok', hypervisor: 'standard', catalogSource: 'fitgirlDaily', sourceUrl: 'https://fitgirl-repacks.site/sample/', repackDetails: { size: '12 GB', languages: 'ENG', magnets: [magnet] } },
		}
		const row = rowSummary(price({ observedLowMinor: 1999 }), analysis({ sources }), now)
		expect(row).toMatchObject({ keyPrice: { minor: 3100 }, observedLow: { minor: 1999 }, repack: { size: '12 GB', languages: 'ENG', magnets: [magnet] } })
		expect(rowSummary(price(), analysis({ sources, isDlc: true }), now).repack).toBeUndefined()
		expect(rowSummary(price(), analysis({ sources: { fitgirl: { status: 'unknown' } } }), now).repack).toBeUndefined()
	})

	it('warns about a hypervisor only on games, not on DLC', () => {
		const sources = { fitgirl: { status: 'ok', hypervisor: 'with' } }
		expect(rowSummary(price(), analysis({ sources }), now).hypervisor).toBe(true)
		expect(rowSummary(price(), analysis({ sources, isDlc: true }), now).hypervisor).toBe(false)
	})
})
