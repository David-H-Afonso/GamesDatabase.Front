import { describe, expect, it } from 'vitest'
import type { SteamWishlistAnalysisItem, SteamWishlistDecision, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { wishlistAdvice } from '../wishlistSorting'
import { decisionBasis, decisionHolds } from './decision'

const checkedAt = '2026-12-26T10:00:00Z'
const price = (finalMinor: number, extra: Partial<SteamWishlistPrice> = {}) =>
	({ appId: 1, status: 'ok', finalMinor, currency: 'EUR', discountPercent: 0, isFree: false, checkedAt, ...extra }) as SteamWishlistPrice
const meta = (keyMinor?: number, archivedcatalog: object = { status: 'unknown', reason: 'noExactMatch' }) =>
	({ sources: { archivedcatalog }, keyPrices: { keyshopMinor: keyMinor, currency: 'EUR', checkedAt } }) as unknown as SteamWishlistAnalysisItem
const found = { status: 'ok', variant: 'standard' }
const chosen = (steam: SteamWishlistPrice | undefined, item: SteamWishlistAnalysisItem | undefined): SteamWishlistDecision => ({
	action: 'superDeal',
	country: 'ES',
	decidedAt: checkedAt,
	...decisionBasis(steam, item),
})

describe('a recommendation chosen by hand', () => {
	const decision = chosen(price(1000), meta(800))

	it('replaces the calculated one while nothing got better', () => {
		expect(wishlistAdvice(price(1000), meta(800).sources, { ...meta(800), decision })).toEqual({ action: 'superDeal', score: 98, manual: true })
		for (const [steam, item] of [
			[price(1000), meta(800)],
			[price(1500), meta(900)],
			[price(1000), meta(780)],
			[undefined, undefined],
			[price(1000, { status: 'error', finalMinor: undefined }), meta(undefined, { status: 'unavailable' })],
		] as const)
			expect(decisionHolds(decision, steam, item)).toBe(true)
	})

	it('ends when Steam or the key drops, or the archive appears or disappears', () => {
		expect(decisionHolds(decision, price(999), meta(800))).toBe(false)
		expect(decisionHolds(decision, price(0, { isFree: true, currency: undefined }), meta(800))).toBe(false)
		expect(decisionHolds(decision, price(1000), meta(700))).toBe(false)
		expect(decisionHolds(decision, price(1000), meta(800, found))).toBe(false)
		expect(decisionHolds(chosen(price(1000), meta(800, found)), price(1000), meta(800))).toBe(false)
		expect(wishlistAdvice(price(999), meta(800).sources, { ...meta(800), decision }).manual).toBeUndefined()
	})

	it('counts a first key only when it beats what Steam asked, and never mixes currencies', () => {
		const withoutKey = chosen(price(1000), meta())
		expect(decisionHolds(withoutKey, price(1000), meta(1200))).toBe(true)
		expect(decisionHolds(withoutKey, price(1000), meta(500))).toBe(false)
		expect(decisionHolds(decision, price(500, { currency: 'USD' }), undefined)).toBe(true)
	})
})
