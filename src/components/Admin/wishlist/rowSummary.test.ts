import { describe, expect, it } from 'vitest'
import type { SteamWishlistAnalysisItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { rowSummary } from './rowSummary'

const now = Date.parse('2026-06-30T00:00:00Z')
const price = (value: Partial<SteamWishlistPrice> = {}) =>
	({ status: 'ok', finalMinor: 2999, currency: 'EUR', isFree: false, discountPercent: 0, checkedAt: '2026-06-29T00:00:00Z', ...value }) as SteamWishlistPrice
const analysis = (value: object) => value as SteamWishlistAnalysisItem

describe('rowSummary', () => {
	it('shows nothing to act on for a game that was never looked up', () => {
		expect(rowSummary(undefined, undefined, now)).toMatchObject({ unchecked: true, steam: undefined, key: undefined, best: undefined, missing: undefined })
		expect(rowSummary(undefined, analysis({ sources: { other: { status: 'unknown', reason: 'unchecked' } } }), now).unchecked).toBe(true)
		expect(rowSummary(undefined, analysis({ sources: { other: { status: 'unknown', reason: 'noExactMatch' } } }), now).unchecked).toBe(false)
	})

	it('keeps unavailable, failed and free apart', () => {
		expect(rowSummary(price({ status: 'unavailable', finalMinor: undefined }), undefined, now).missing).toBe('unavailable')
		expect(rowSummary(price({ status: 'error', finalMinor: undefined }), undefined, now).missing).toBe('error')
		expect(rowSummary(price({ isFree: true, finalMinor: 0 }), undefined, now)).toMatchObject({ free: true, best: 'steam', missing: undefined })
	})

	it('keeps the last price with its date when a check fails, without recommending it', () => {
		const failed = price({ status: 'unknown', finalMinor: undefined, currency: undefined, lastKnownMinor: 299, lastKnownCurrency: 'EUR', lastKnownAt: '2026-06-01T00:00:00Z' })
		const previous = { status: 'ok', finalMinor: 150, currency: 'EUR', merchant: 'Keyhouse', checkedAt: '2026-06-02T00:00:00Z' }
		for (const status of ['blocked', 'unavailable', 'skipped']) {
			const row = rowSummary(failed, analysis({ sources: { akp: { status, reason: 'blocked', previous } } }), now)
			expect(row).toMatchObject({
				steam: undefined,
				key: undefined,
				best: undefined,
				merchant: 'Keyhouse',
				lastSteam: { minor: 299, date: '2026-06-01T00:00:00Z' },
				lastKey: { minor: 150, date: '2026-06-02T00:00:00Z' },
			})
			expect(row.tone).not.toBe('buy')
		}
		expect(rowSummary(failed, analysis({ sources: { akp: { status: 'unknown', reason: 'noExactMatch', previous } } }), now).lastKey).toBeUndefined()
	})

	it('dates a Steam price only when it is no longer recent', () => {
		expect(rowSummary(price(), undefined, now).staleSince).toBeUndefined()
		expect(rowSummary(price({ checkedAt: '2026-05-01T00:00:00Z' }), undefined, now).staleSince).toBe('2026-05-01T00:00:00Z')
	})

	it('keeps both prices apart, and marks neither when a key is only a bit cheaper', () => {
		const row = rowSummary(price(), analysis({ sources: { akp: { status: 'ok', finalMinor: 1450, currency: 'EUR', merchant: 'Keyhouse' }, other: { status: 'unknown', reason: 'noExactMatch' } } }), now)
		expect(row).toMatchObject({ action: 'keyshop', tone: 'quiet', best: undefined, merchant: 'Keyhouse', key: { minor: 1450 }, steam: { minor: 2999 } })
	})

	it('marks the price that each recommendation is about', () => {
		const akp = { status: 'ok', finalMinor: 900, currency: 'EUR', merchant: 'Keyhouse' }
		expect(rowSummary(price(), analysis({ sources: { akp } }), now)).toMatchObject({ action: 'keyDeal', tone: 'buy', best: 'key' })
		expect(rowSummary(price({ finalMinor: 499, discountPercent: 85 }), analysis({ sources: { akp } }), now)).toMatchObject({ action: 'superDeal', tone: 'buy', best: 'steam' })
	})

	it("does not show Steam's own offer on AllKeyShop as a key", () => {
		const row = rowSummary(price(), analysis({ sources: { akp: { status: 'ok', finalMinor: 2999, currency: 'EUR', merchant: 'Steam' } } }), now)
		expect(row).toMatchObject({ key: undefined, merchant: undefined, keyState: 'official' })
	})

	it('gives the key and the lowest price seen, and names the module where the game is already available', () => {
		const sources = {
			akp: { status: 'ok', finalMinor: 3100, currency: 'EUR' },
			other: { status: 'ok', badgeId: 'owned', alreadyAvailable: true },
		}
		const row = rowSummary(price({ observedLowMinor: 1999 }), analysis({ sources }), now)
		expect(row).toMatchObject({ key: { minor: 3100 }, observedLow: { minor: 1999 }, action: 'available', availableOn: 'other' })
		expect(rowSummary(price(), analysis({ sources: { other: { status: 'ok', alreadyAvailable: false } } }), now).availableOn).toBeUndefined()
		expect(rowSummary(price(), analysis({ sources: { other: { status: 'ok', alreadyAvailable: true }, second: { status: 'ok', alreadyAvailable: true } } }), now).availableOn).toBe('other')
	})

	it('marks a missing-source recommendation when every module says it does not have the game', () => {
		const row = rowSummary(price({ finalMinor: 399, discountPercent: 20 }), analysis({ sources: { other: { status: 'unknown', reason: 'noExactMatch' } } }), now)
		expect(row).toMatchObject({ action: 'smallBuy', tone: 'buy' })
	})
})
