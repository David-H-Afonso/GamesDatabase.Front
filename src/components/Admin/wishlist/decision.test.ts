import { describe, expect, it } from 'vitest'
import type { SteamWishlistAnalysisItem, SteamWishlistDecision, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { wishlistAdvice } from '../wishlistSorting'
import { decisionBasis, decisionHolds } from './decision'

const checkedAt = '2026-12-26T10:00:00Z'
const price = (finalMinor: number, extra: Partial<SteamWishlistPrice> = {}) =>
	({ appId: 1, status: 'ok', finalMinor, currency: 'EUR', discountPercent: 0, isFree: false, checkedAt, ...extra }) as SteamWishlistPrice
const missing = { status: 'unknown', reason: 'noExactMatch' } as const
const found = { status: 'ok', badgeId: 'owned', alreadyAvailable: true } as const
const meta = (keyMinor?: number, source: object = missing) =>
	({ sources: { other: source }, keyPrices: { keyshopMinor: keyMinor, currency: 'EUR', checkedAt } }) as unknown as SteamWishlistAnalysisItem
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
		expect(decision).toMatchObject({ alternative: 'missing' })
	})

	it('ends when Steam or the key drops, or availability changes', () => {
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

	it('takes a choice saved before the field existed as unknown, and one source finding it counts as available', () => {
		const old = { action: 'wait', country: 'ES', steamMinor: 1000, keyMinor: 800, currency: 'EUR', decidedAt: checkedAt } as unknown as SteamWishlistDecision
		expect(decisionHolds(old, price(1000), meta(800, missing))).toBe(true)
		expect(decisionHolds(old, price(1000), meta(800, found))).toBe(false)
		expect(decisionHolds(decision, price(1000), { ...meta(800), sources: { other: missing, second: found } })).toBe(false)
		expect(decisionBasis(price(1000), meta(800)).alternative).toBe('missing')
		expect(decisionBasis(price(1000), meta(800, found)).alternative).toBe('available')
		expect(decisionBasis(price(1000), undefined).alternative).toBe('unknown')
	})
})
