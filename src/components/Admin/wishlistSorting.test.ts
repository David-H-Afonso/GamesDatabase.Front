import { describe, expect, it } from 'vitest'
import type { SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { archiveSize, sortWishlist, wishlistAdvice } from './wishlistSorting'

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

describe('wishlist sorting', () => {
	it('puts free and cheaper known prices first, and unknown prices last', () => {
		expect(ids(sortWishlist(items, { 1: price(1, 100), 2: price(2, 0) }, 'price'))).toEqual([2, 1, 3])
	})
	it('shows a lower gift as a region check instead of recommending Steam or an unverified gift', () => {
		const archivedcatalog = { status: 'unknown', reason: 'noExactMatch' } as const
		const steam = price(1, 678, 'EUR', 30)
		const akp = { status: 'ok', merchant: 'Steam', finalMinor: 678, currency: 'EUR', unverifiedGift: { finalMinor: 461, currency: 'EUR', merchant: 'Kinguin' } } as const
		expect(wishlistAdvice(steam, { akp, archivedcatalog }).action).toBe('reviewGift')
		expect(wishlistAdvice(steam, { akp: { ...akp, merchant: 'Seller', finalMinor: 525 }, archivedcatalog }).action).toBe('keyshop')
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
					archivedcatalog: { status: 'ok', variant: 'with' },
				},
			},
		} as const
		expect(ids(sortWishlist(items, prices, 'score', analysis))).toEqual([2, 3, 1])
		expect(ids(sortWishlist(items, prices, 'action', analysis))).toEqual([3, 2, 1])
	})
	it('flags worthwhile Steam prices without claiming they beat an unverified source', () => {
		const noMatch = { status: 'unknown', reason: 'noExactMatch' } as const
		const official = { status: 'ok', merchant: 'Steam', finalMinor: 399, currency: 'EUR' } as const
		const standard = { status: 'ok', variant: 'standard' } as const
		expect(wishlistAdvice(price(4738100, 599, 'EUR', 25), { akp: noMatch, archivedcatalog: noMatch }).action).toBe('offer')
		expect(wishlistAdvice(price(996580, 399, 'EUR', 90), { akp: official, archivedcatalog: standard }).action).toBe('superDeal')
		expect(
			wishlistAdvice(price(996580, 399, 'EUR', 90), {
				akp: { ...official, merchant: 'External shop', finalMinor: 200 },
				archivedcatalog: noMatch,
			}).action
		).toBe('keyDeal')
	})

	it('puts Super deal first and Grab the deal second when sorting by recommendation', () => {
		const sources = { akp: { status: 'unknown', reason: 'noExactMatch' }, archivedcatalog: { status: 'unknown', reason: 'noExactMatch' } } as const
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
		expect(wishlistAdvice(deal, { akp: { status: 'ok', merchant: 'Steam', currency: 'EUR' }, archivedcatalog: { status: 'pending' } }).action).toBe('checking')
		expect(wishlistAdvice(deal, { akp: { status: 'unknown', reason: 'markup' }, archivedcatalog: { status: 'ok', variant: 'with' } })).toMatchObject({
			action: 'superDeal',
			provisional: true,
		})
	})

	it('reviews a manually found ArchivedCatalog listing instead of recommending a key as if no listing existed', () => {
		const steam = price(239140, 249, 'EUR', 90)
		const akp = { status: 'ok', finalMinor: 189, currency: 'EUR', merchant: 'Shop' } as const
		const archivedcatalog = { status: 'unknown', reason: 'manualFound', correctionSource: 'manual', sourceUrl: 'https://archived-source.invalid/dying-light-v1-6-0-all-dlcs/' } as const
		expect(wishlistAdvice(steam, { akp, archivedcatalog }).action).toBe('reviewArchivedCatalog')
	})
	it('recommends a cheaper key, and calls it a deal only far below the usual price', () => {
		const archivedcatalog = { status: 'unknown', reason: 'noExactMatch' } as const
		const key = (finalMinor: number) => ({ akp: { status: 'ok', finalMinor, currency: 'EUR', merchant: 'Shop' } as const, archivedcatalog })
		expect(wishlistAdvice(price(1, 5999), key(5800)).action).toBe('keyshop')
		expect(wishlistAdvice(price(1, 5999), key(3500)).action).toBe('keyshop')
		expect(wishlistAdvice(price(1, 5999), key(1990)).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 2999), key(115)).action).toBe('wait')
	})
	it('prefers a cheaper key unless Steam is a bargain and the key saves less than 20%', () => {
		const archivedcatalog = { status: 'unknown', reason: 'noExactMatch' } as const
		const key = (finalMinor: number) => ({ akp: { status: 'ok', finalMinor, currency: 'EUR', merchant: 'Shop' } as const, archivedcatalog })
		expect(wishlistAdvice(price(1, 399, 'EUR', 90), key(350)).action).toBe('superDeal')
		expect(wishlistAdvice(price(1, 399, 'EUR', 90), key(319)).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 999, 'EUR', 80), key(950)).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 499, 'EUR', 70), key(450)).action).toBe('keyDeal')
		expect(wishlistAdvice({ ...price(1, 399, 'EUR', 90), observedLowMinor: 199 }, key(390)).action).toBe('keyDeal')
	})
	it('never recommends buying at full price just because Steam is the cheapest shop', () => {
		const akp = { status: 'ok', merchant: 'Steam', finalMinor: 5999, currency: 'EUR' } as const
		const archivedcatalog = { status: 'unknown', reason: 'noExactMatch' } as const
		expect(wishlistAdvice(price(1, 5999), { akp, archivedcatalog }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399), { akp, archivedcatalog }).action).toBe('wait')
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
	it('recommends small cheap games that are not on ArchivedCatalog at a modest discount', () => {
		const missing = { status: 'unknown', reason: 'noExactMatch' } as const
		const key = { status: 'ok', finalMinor: 300, currency: 'EUR', merchant: 'Shop' } as const
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { archivedcatalog: missing }).action).toBe('smallBuy')
		// A archive that may be the same game is not "no archive".
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { archivedcatalog: { status: 'unknown', catalogCoverage: 'catalogNeedsReview' } }).action).not.toBe('smallBuy')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { akp: key, archivedcatalog: missing }).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 399, 'EUR', 10), { archivedcatalog: missing }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 599, 'EUR', 20), { archivedcatalog: missing }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { archivedcatalog: { status: 'unknown', reason: 'timeout' } }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 399, 'EUR', 20), { archivedcatalog: { status: 'ok', variant: 'standard' } }).action).toBe('available')
	})
	it('keeps archives, variant and DLC rules outside big sales', () => {
		const akp = { status: 'ok', finalMinor: 900, currency: 'EUR' } as const
		const archivedcatalog = { status: 'ok', variant: 'standard', edition: 'Premium Edition' } as const
		const steam = price(1, 1999, 'EUR', 10)
		expect(wishlistAdvice(steam, { akp, archivedcatalog })).toMatchObject({ action: 'available', score: 55 })
		expect(wishlistAdvice(steam, { akp, archivedcatalog }, { onlineHeavy: true }).alternative).toBe('keyshop')
		expect(wishlistAdvice(steam, { akp, archivedcatalog: { ...archivedcatalog, variant: 'with' } }).action).toBe('waitKey')
		expect(wishlistAdvice(steam, { archivedcatalog: { ...archivedcatalog, variant: 'with' } }).action).toBe('waitVariant')
		expect(wishlistAdvice(steam, { akp, archivedcatalog }, { isDlc: true }).action).toBe('reviewKey')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { archivedcatalog }).action).toBe('available')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { archivedcatalog }, { onlineHeavy: true })).toMatchObject({ action: 'steamOpportunity', provisional: true })
		expect(wishlistAdvice(price(1, 2999), { akp, archivedcatalog }).action).toBe('available')
		expect(wishlistAdvice(price(1, 2999), { akp, archivedcatalog }, { onlineHeavy: true }).action).toBe('keyDeal')
		expect(wishlistAdvice(price(1, 399, 'EUR', 90), { archivedcatalog }).action).toBe('superDeal')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { archivedcatalog: { ...archivedcatalog, variant: 'with' } }).action).toBe('steamOpportunity')
		expect(wishlistAdvice(undefined, { archivedcatalog }).action).toBe('available')
	})
	it('keeps unknown amounts last in both directions', () => {
		const prices = { 1: price(1, 900, 'EUR', 10), 3: { ...price(3, 300, 'EUR', 50), observedLowMinor: 200 } }
		expect(ids(sortWishlist(items, prices, 'price'))).toEqual([3, 1, 2])
		expect(ids(sortWishlist(items, prices, 'price', {}, true))).toEqual([1, 3, 2])
		expect(ids(sortWishlist(items, prices, 'discount'))).toEqual([3, 1, 2])
		expect(ids(sortWishlist(items, prices, 'discount', {}, true))).toEqual([1, 3, 2])
		expect(ids(sortWishlist(items, prices, 'low', {}, true))).toEqual([3, 1, 2])
	})
	it('sorts archives by their real size', () => {
		const sized = (appId: number, size: string) => ({ appId, name: '', status: 'ok', attempts: 1, sources: { archivedcatalog: { status: 'ok', archiveDetails: { size } } } }) as const
		expect(ids(sortWishlist(items, {}, 'size', { 1: sized(1, 'from 12.4 GB'), 3: sized(3, '850 MB') }))).toEqual([3, 1, 2])
		expect(archiveSize('28,7/30 GB')).toBeCloseTo(28.7 * 1024)
		expect(archiveSize('unknown')).toBeUndefined()
	})
	it('sorts verified AllKeyShop amounts and leaves unavailable offers last', () => {
		const analysis = {
			1: { appId: 1, name: '', status: 'ok', attempts: 1, sources: { akp: { status: 'ok', finalMinor: 900, currency: 'EUR' } } },
			2: { appId: 2, name: '', status: 'ok', attempts: 1, sources: { akp: { status: 'ok', finalMinor: 400, currency: 'EUR' } } },
		} as const
		expect(ids(sortWishlist(items, {}, 'akp', analysis))).toEqual([2, 1, 3])
	})
	it('shows a listing for review when its method is unknown and ignores invalid keys', () => {
		expect(
			wishlistAdvice(price(1, 2000, 'EUR', 10), {
				akp: { status: 'ok', finalMinor: 900, currency: 'GBP' },
				archivedcatalog: { status: 'ok', variant: 'unknown' },
			}).action
		).toBe('reviewArchivedCatalog')
		expect(
			wishlistAdvice(price(1, 2000, 'EUR', 10), {
				akp: { status: 'skipped', previous: { status: 'ok', finalMinor: 900, currency: 'EUR' } },
			}).action
		).toBe('wait')
	})
})
