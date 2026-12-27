import { describe, expect, it } from 'vitest'
import type { SteamWishlistBrowserObservation, SteamWishlistKeyPrices } from '@/services/SteamService/SteamService'
import { bestKey } from './bestKey'
import { rowSummary } from './rowSummary'

const today = '2026-12-25T10:00:00Z'
const lastWeek = '2026-12-18T10:00:00Z'
const gg = (extra: Partial<SteamWishlistKeyPrices> = {}): SteamWishlistKeyPrices => ({
	keyshopMinor: 500,
	currency: 'EUR',
	sourceUrl: 'https://gg.deals/game/a/',
	checkedAt: today,
	...extra,
})
const akp = (extra: Partial<SteamWishlistBrowserObservation> = {}): SteamWishlistBrowserObservation => ({
	status: 'ok',
	finalMinor: 700,
	currency: 'EUR',
	merchant: 'Shop',
	checkedAt: today,
	...extra,
})

describe('bestKey', () => {
	it('keeps the cheapest of both sources', () => {
		expect(bestKey(akp(), gg())).toMatchObject({ finalMinor: 500, merchant: 'GG.deals' })
		expect(bestKey(akp({ finalMinor: 400 }), gg())).toMatchObject({ finalMinor: 400, merchant: 'Shop' })
	})

	it('uses gg.deals when AllKeyShop is blocked, pending, only has Steam or was never read', () => {
		for (const source of [akp({ status: 'blocked' }), akp({ status: 'pending' }), akp({ merchant: 'Steam', finalMinor: 300 }), undefined])
			expect(bestKey(source, gg())).toMatchObject({ status: 'ok', finalMinor: 500 })
	})

	it('falls back to AllKeyShop, never mixes currencies and respects a manual review', () => {
		expect(bestKey(akp(), gg({ keyshopMinor: undefined }))).toMatchObject({ finalMinor: 700 })
		expect(bestKey(akp(), gg({ currency: 'USD' }))).toMatchObject({ finalMinor: 700 })
		const manual = akp({ status: 'unknown', reason: 'manualMissing', correctionSource: 'manual' })
		expect(bestKey(manual, gg())).toBe(manual)
	})

	it('tells apart no key on sale from a shop that was not reached', () => {
		const none = gg({ keyshopMinor: undefined })
		for (const source of [undefined, akp({ status: 'unavailable', reason: 'unreachable' }), akp({ status: 'pending' })])
			expect(bestKey(source, none, today)).toMatchObject({ status: 'unknown', reason: 'noKeys' })
		expect(bestKey(akp({ status: 'blocked', previous: akp() }), none, today)).toMatchObject({ reason: 'noKeys', previous: { finalMinor: 700 } })
		expect(bestKey(akp({ status: 'blocked' }), { ...none, checkedAt: lastWeek }, today)).toMatchObject({ status: 'blocked' })
	})

	it('shows a price gg.deals gave in an earlier check only as the last price', () => {
		const old = gg({ checkedAt: lastWeek })
		expect(bestKey(akp({ status: 'blocked' }), old, today)).toMatchObject({ status: 'blocked', previous: { finalMinor: 500 } })
		expect(bestKey(akp(), old, today)).toMatchObject({ finalMinor: 700 })
		const steam = { appId: 1, status: 'ok' as const, finalMinor: 1000, initialMinor: 1000, currency: 'EUR', discountPercent: 0, isFree: false, checkedAt: today }
		const row = rowSummary(steam as never, { appId: 1, name: 'A', status: 'ok', attempts: 1, keyPrices: old, sources: {} }, Date.parse(today))
		expect(row.key).toBeUndefined()
		expect(row.lastKey).toMatchObject({ minor: 500, date: lastWeek })
	})
})
