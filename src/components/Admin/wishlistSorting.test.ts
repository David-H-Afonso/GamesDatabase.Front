import { describe, expect, it } from 'vitest'
import type { SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { providerState, sortWishlist, sourceSize, wishlistAdvice } from './wishlistSorting'

const items: SteamWishlistItem[] = [1, 2, 3].map((appId, position) => ({
	appId,
	position,
	name: String(appId),
	firstImportedAt: '',
	lastSeenAt: '',
}))
const price = (appId: number, finalMinor: number, currency = 'EUR', discountPercent = 0): SteamWishlistPrice => ({
	appId,
	finalMinor,
	currency,
	discountPercent,
	status: 'ok',
	provider: 'steam',
	country: 'ES',
	checkedAt: '',
})
const ids = (rows: SteamWishlistItem[]) => rows.map((row) => row.appId)
const missing = { status: 'unknown', reason: 'noExactMatch' } as const
const available = { status: 'ok', badgeId: 'owned', alreadyAvailable: true } as const
const present = { status: 'ok', badgeId: 'owned', alreadyAvailable: false } as const

describe('wishlist sorting', () => {
	it('puts free and cheaper known prices first, and unknown prices last', () => {
		expect(ids(sortWishlist(items, { 1: price(1, 100), 2: price(2, 0) }, 'price'))).toEqual([2, 1, 3])
	})
	it('shows a lower gift as a region check instead of recommending Steam or an unverified gift', () => {
		const steam = price(1, 678, 'EUR', 30)
		const akp = { status: 'ok', merchant: 'Steam', finalMinor: 678, currency: 'EUR', unverifiedGift: { finalMinor: 461, currency: 'EUR', merchant: 'Kinguin' } } as const
		expect(wishlistAdvice(steam, { akp, other: missing }).action).toBe('reviewGift')
		expect(wishlistAdvice(steam, { akp: { ...akp, merchant: 'Seller', finalMinor: 525 }, other: missing }).action).toBe('keyshop')
	})
	it('never compares prices in different currencies', () => {
		expect(ids(sortWishlist(items, { 1: price(1, 100, 'EUR'), 2: price(2, 1, 'JPY') }, 'price'))).toEqual([1, 2, 3])
	})
	it('puts unknown discounts after zero and breaks ties by original position', () => {
		expect(ids(sortWishlist(items, { 2: price(2, 100, 'EUR', 0), 3: price(3, 100, 'EUR', 20) }, 'discount'))).toEqual([3, 2, 1])
	})
	it('sorts scores and actions deterministically', () => {
		const prices = { 1: price(1, 2500, 'EUR', 10), 2: { ...price(2, 0), isFree: true }, 3: price(3, 500, 'EUR', 70) }
		const analysis = {
			3: {
				appId: 3,
				name: '',
				status: 'ok',
				attempts: 1,
				sources: {
					akp: { status: 'ok', finalMinor: 600, currency: 'EUR' },
					other: missing,
				},
			},
		} as const
		expect(ids(sortWishlist(items, prices, 'score', analysis))).toEqual([2, 3, 1])
		expect(ids(sortWishlist(items, prices, 'action', analysis))).toEqual([3, 2, 1])
	})
	it('flags worthwhile Steam prices without claiming they beat an unverified source', () => {
		const official = { status: 'ok', merchant: 'Steam', finalMinor: 399, currency: 'EUR' } as const
		expect(wishlistAdvice(price(4738100, 599, 'EUR', 25), { akp: missing, other: missing }).action).toBe('offer')
		expect(wishlistAdvice(price(996580, 399, 'EUR', 90), { akp: official, other: available }).action).toBe('superDeal')
		expect(
			wishlistAdvice(price(996580, 399, 'EUR', 90), {
				akp: { ...official, merchant: 'External shop', finalMinor: 200 },
				other: missing,
			}).action
		).toBe('keyDeal')
	})

	it('puts Super deal first and Grab the deal second when sorting by recommendation', () => {
		const sources = { akp: { status: 'unknown', reason: 'noExactMatch' }, other: missing } as const
		const analysis = Object.fromEntries(items.map((item) => [item.appId, { ...item, status: 'ok' as const, attempts: 1, sources }]))
		const prices = { 1: price(1, 299, 'EUR', 20), 2: price(2, 599, 'EUR', 70), 3: price(3, 399, 'EUR', 90) }
		expect(wishlistAdvice(prices[2], sources).action).toBe('steamOpportunity')
		expect(ids(sortWishlist(items, prices, 'action', analysis))).toEqual([3, 2, 1])
	})
	it('shows good Steam prices as provisional when comparisons are incomplete', () => {
		const deal = price(1, 299, 'EUR', 90)
		expect(wishlistAdvice(deal)).toMatchObject({ action: 'superDeal', provisional: true })
		expect(wishlistAdvice(deal, { akp: { status: 'pending' } }, { isDlc: true }).action).toBe('checking')
		expect(
			wishlistAdvice(deal, {
				akp: {
					status: 'unavailable',
					previous: {
						status: 'ok',
						merchant: 'External shop',
						currency: 'EUR',
						finalMinor: 199,
					},
				},
			}).action
		).toBe('verifySources')
		expect(wishlistAdvice(deal, { akp: { status: 'ok', merchant: 'Steam', currency: 'EUR' }, other: { status: 'pending' } }).action).toBe('checking')
		expect(wishlistAdvice(deal, { akp: { status: 'unknown', reason: 'markup' }, other: present })).toMatchObject({
			action: 'superDeal',
			provisional: true,
		})
	})

	it('recommends a cheaper key, and calls it a deal only far below the usual price', () => {
		const key = (finalMinor: number) => ({ akp: { status: 'ok', finalMinor, currency: 'EUR', merchant: 'Shop' } as const, other: missing })
		expect(wishlistAdvice(price(1, 5999), key(5800)).action).toBe('keyshop')
		expect(wishlistAdvice(price(1, 5999), key(3500)).action).toBe('keyshop')
		expect(wishlistAdvice(price(1, 5999), key(1990)).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 2999), key(115)).action).toBe('wait')
	})
	it('prefers a cheaper key unless Steam is a bargain and the key saves less than 20%', () => {
		const key = (finalMinor: number) => ({ akp: { status: 'ok', finalMinor, currency: 'EUR', merchant: 'Shop' } as const, other: missing })
		expect(wishlistAdvice(price(1, 399, 'EUR', 90), key(350)).action).toBe('superDeal')
		expect(wishlistAdvice(price(1, 399, 'EUR', 90), key(319)).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 999, 'EUR', 80), key(950)).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 499, 'EUR', 70), key(450)).action).toBe('keyDeal')
		expect(wishlistAdvice({ ...price(1, 399, 'EUR', 90), observedLowMinor: 199 }, key(390)).action).toBe('keyDeal')
	})
	it('never recommends buying at full price just because Steam is the cheapest shop', () => {
		const akp = { status: 'ok', merchant: 'Steam', finalMinor: 5999, currency: 'EUR' } as const
		expect(wishlistAdvice(price(1, 5999), { akp, other: missing }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399), { akp, other: missing }).action).toBe('wait')
	})
	it('judges a sale by the usual price, and a super deal by the amount too', () => {
		expect(wishlistAdvice(price(1, 1199, 'EUR', 80)).action).toBe('steamOpportunity')
		expect(wishlistAdvice(price(1, 499, 'USD', 80)).action).toBe('superDeal')
		expect(wishlistAdvice(price(1, 1999, 'EUR', 66)).action).toBe('steamOpportunity')
		expect(wishlistAdvice(price(1, 1999, 'EUR', 65)).action).toBe('offer')
		// 90% off a 5 euro game saves next to nothing.
		expect(wishlistAdvice(price(1, 49, 'EUR', 90)).action).toBe('steamOpportunity')
	})
	it('does not call it a deal when it has been cheaper or the sale may be over', () => {
		const now = Date.parse('2026-06-30T00:00:00Z')
		const deal = { ...price(1, 499, 'EUR', 85), checkedAt: '2026-06-29T00:00:00Z' }
		expect(wishlistAdvice({ ...deal, observedLowMinor: 499 }, undefined, undefined, now).action).toBe('superDeal')
		expect(wishlistAdvice({ ...deal, observedLowMinor: 299 }, undefined, undefined, now).action).toBe('beenCheaper')
		expect(wishlistAdvice({ ...deal, checkedAt: '2026-06-01T00:00:00Z' }, undefined, undefined, now).action).toBe('recheck')
	})
	it('recommends small cheap games only when sources checked and said they do not have it', () => {
		const key = { status: 'ok', finalMinor: 300, currency: 'EUR', merchant: 'Shop' } as const
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: missing }).action).toBe('smallBuy')
		// With no modules the recommendation comes from prices alone.
		expect(wishlistAdvice(price(1, 399, 'EUR', 20)).action).toBe('wait')
		// A source that may have it is not "no alternative".
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: { status: 'unknown', reason: 'markup' } }).action).not.toBe('smallBuy')
		// Every loaded module has to say it is missing.
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: missing, second: missing, third: { status: 'unknown', reason: 'manualMissing' } }).action).toBe('smallBuy')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: missing, second: missing, third: { status: 'unknown', reason: 'timeout' } }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { akp: key, other: missing }).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 399, 'EUR', 10), { other: missing }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 599, 'EUR', 20), { other: missing }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: { status: 'unknown', reason: 'timeout' } }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: available }).action).toBe('available')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { other: present }).action).toBe('wait')
	})
	it('treats a game available in another library like a real alternative, except online', () => {
		const akp = { status: 'ok', finalMinor: 900, currency: 'EUR' } as const
		const steam = price(1, 1999, 'EUR', 10)
		expect(wishlistAdvice(steam, { akp, other: available })).toMatchObject({ action: 'available', score: 55 })
		expect(wishlistAdvice(steam, { akp, other: available }, { onlineHeavy: true }).action).toBe('keyshop')
		expect(wishlistAdvice(steam, { other: present }).action).toBe('wait')
		expect(wishlistAdvice(steam, { akp, other: available }, { isDlc: true }).action).toBe('reviewKey')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { other: available }).action).toBe('available')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { other: available }, { onlineHeavy: true })).toMatchObject({ action: 'steamOpportunity', provisional: true })
		expect(wishlistAdvice(price(1, 2999), { akp, other: available }).action).toBe('available')
		expect(wishlistAdvice(price(1, 2999), { akp, other: available }, { onlineHeavy: true }).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 399, 'EUR', 90), { other: available }).action).toBe('superDeal')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { other: present }).action).toBe('steamOpportunity')
		expect(wishlistAdvice(undefined, { other: available }).action).toBe('available')
		// Any of several modules saying it is already available is enough.
		expect(wishlistAdvice(price(1, 2999), { other: missing, second: missing, third: available }).action).toBe('available')
	})
	it('keeps unknown amounts last in both directions', () => {
		const prices = { 1: price(1, 900, 'EUR', 10), 3: { ...price(3, 300, 'EUR', 50), observedLowMinor: 200 } }
		expect(ids(sortWishlist(items, prices, 'price'))).toEqual([3, 1, 2])
		expect(ids(sortWishlist(items, prices, 'price', {}, true))).toEqual([1, 3, 2])
		expect(ids(sortWishlist(items, prices, 'discount'))).toEqual([3, 1, 2])
		expect(ids(sortWishlist(items, prices, 'discount', {}, true))).toEqual([1, 3, 2])
		expect(ids(sortWishlist(items, prices, 'low', {}, true))).toEqual([3, 1, 2])
	})
	it('sorts sources by their real size and by their state', () => {
		const sized = (appId: number, size: string, badgeId = 'owned', alreadyAvailable = true) =>
			({
				appId,
				name: '',
				status: 'ok',
				attempts: 1,
				sources: { other: { status: 'ok', badgeId, size, alreadyAvailable } },
			}) as const
		expect(ids(sortWishlist(items, {}, 'size:other', { 1: sized(1, 'from 12.4 GB'), 3: sized(3, '850 MB') }))).toEqual([3, 1, 2])
		expect(sourceSize('28,7/30 GB')).toBeCloseTo(28.7 * 1024)
		expect(sourceSize('unknown')).toBeUndefined()
		const states = {
			1: { appId: 1, name: '', status: 'ok', attempts: 1, sources: { other: { status: 'ok', badgeId: 'owned' } } },
			3: { appId: 3, name: '', status: 'ok', attempts: 1, sources: { other: { status: 'unknown', reason: 'noExactMatch' } } },
		} as const
		expect(ids(sortWishlist(items, {}, 'source:other', states))).toEqual([3, 1, 2])
	})
	it('sorts verified AllKeyShop amounts and leaves unavailable offers last', () => {
		const analysis = {
			1: { appId: 1, name: '', status: 'ok', attempts: 1, sources: { akp: { status: 'ok', finalMinor: 900, currency: 'EUR' } } },
			2: { appId: 2, name: '', status: 'ok', attempts: 1, sources: { akp: { status: 'ok', finalMinor: 400, currency: 'EUR' } } },
		} as const
		expect(ids(sortWishlist(items, {}, 'akp', analysis))).toEqual([2, 1, 3])
	})
	it('ignores invalid keys', () => {
		expect(
			wishlistAdvice(price(1, 2000, 'EUR', 10), {
				akp: { status: 'skipped', previous: { status: 'ok', finalMinor: 900, currency: 'EUR' } },
			}).action
		).toBe('wait')
	})
	it('uses the badge id as the state of a found source and keeps manual reviews apart', () => {
		expect(providerState(undefined)).toBe('unchecked')
		expect(providerState(available)).toBe('owned')
		expect(providerState({ status: 'ok' })).toBe('ok')
		expect(providerState({ status: 'unknown', reason: 'manualFound', correctionSource: 'manual' })).toBe('manualFound')
		expect(providerState({ status: 'unknown', reason: 'manualMissing', correctionSource: 'manual' })).toBe('manualMissing')
	})
})
