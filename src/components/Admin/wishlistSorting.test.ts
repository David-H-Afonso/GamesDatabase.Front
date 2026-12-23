import { describe, expect, it } from 'vitest'
import type { SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { sortWishlist, wishlistAdvice } from './wishlistSorting'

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
		).toBe('keyshop')
	})

	it('puts Super deal first and Grab the deal second when sorting by recommendation', () => {
		const sources = { akp: { status: 'unknown', reason: 'noExactMatch' }, archivedcatalog: { status: 'unknown', reason: 'noExactMatch' } } as const
		const analysis = Object.fromEntries(items.map((item) => [item.appId, { ...item, status: 'ok' as const, attempts: 1, sources }]))
		const prices = { 1: price(1, 299, 'EUR', 20), 2: price(2, 599, 'EUR', 90), 3: price(3, 399, 'EUR', 90) }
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
	it('prioritizes verified standard listings, excludes variant and checks the actual key thresholds', () => {
		const akp = { status: 'ok', finalMinor: 115, currency: 'EUR' } as const
		const archivedcatalog = { status: 'ok', variant: 'standard', edition: 'Premium Edition' } as const
		expect(wishlistAdvice(price(1, 299, 'EUR', 95), { akp, archivedcatalog })).toMatchObject({ action: 'available', score: 78 })
		expect(wishlistAdvice(price(1, 299, 'EUR', 95), { akp, archivedcatalog: { ...archivedcatalog, variant: 'with' } })).toMatchObject({ action: 'keyshop', score: 88 })
		expect(wishlistAdvice(price(1, 2999), { akp }).action).toBe('wait')
		expect(wishlistAdvice(price(1, 299, 'EUR', 95), { akp, archivedcatalog }, { isDlc: true }).action).toBe('reviewKey')
		expect(wishlistAdvice(price(1, 299, 'EUR', 95), { akp, archivedcatalog }, { onlineHeavy: true }).alternative).toBe('keyshop')
		expect(wishlistAdvice(price(1, 600, 'EUR', 75), { archivedcatalog })).toMatchObject({ action: 'steamOpportunity', provisional: true })
		expect(wishlistAdvice(undefined, { archivedcatalog }).action).toBe('available')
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
