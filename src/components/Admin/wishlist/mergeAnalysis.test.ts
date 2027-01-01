import { describe, expect, it } from 'vitest'
import type { SteamWishlistAnalysisItem, SteamWishlistAnalysisJob } from '@/services/SteamService/SteamService'
import { mergeAnalysis } from './mergeAnalysis'

const checkedAt = '2026-12-28T10:00:00Z'
const item = (appId: number, sources: SteamWishlistAnalysisItem['sources']) => ({ appId, name: `Game ${appId}`, status: 'ok', attempts: 1, sources }) as SteamWishlistAnalysisItem
const job = (state: string, items: SteamWishlistAnalysisItem[]) => ({ id: 'job', country: 'ES', state, items }) as SteamWishlistAnalysisJob

describe('mergeAnalysis', () => {
	const saved = {
		country: 'ES',
		items: [item(1, { akp: { status: 'ok', finalMinor: 250, currency: 'EUR', checkedAt }, 'other-libraries': { status: 'ok', checkedAt } })],
	}

	it('keeps what was known while a new analysis has not reached the game yet', () => {
		const merged = mergeAnalysis(
			saved,
			job('running', [item(1, { akp: { status: 'pending' }, 'other-libraries': { status: 'pending' } }), item(2, { akp: { status: 'pending' } })]),
			'ES'
		)
		expect(merged[1].sources?.akp).toMatchObject({ status: 'ok', finalMinor: 250 })
		expect(merged[1].sources?.['other-libraries']?.status).toBe('ok')
		expect(merged[2].sources?.akp?.status).toBe('pending')
	})

	it('shows the new check as soon as it arrives', () => {
		const merged = mergeAnalysis(saved, job('running', [item(1, { akp: { status: 'ok', finalMinor: 199, currency: 'EUR', checkedAt: '2027-01-01T10:00:00Z' } })]), 'ES')
		expect(merged[1].sources?.akp).toMatchObject({ finalMinor: 199 })
	})

	it('keeps a manual review and any saved module, and drops cancelled checks', () => {
		const withManual = {
			country: 'ES',
			items: [
				item(1, {
					akp: { status: 'ok', finalMinor: 250, currency: 'EUR', checkedAt },
					'other-libraries': { status: 'unknown', reason: 'manualFound', correctionSource: 'manual', sourceUrl: 'https://example.test/manual' },
					'old-source': { status: 'ok', checkedAt },
				}),
			],
		}
		const merged = mergeAnalysis(
			withManual,
			job('running', [item(1, { akp: { status: 'cancelled' }, 'other-libraries': { status: 'pending' }, fresh: { status: 'pending' } })]),
			'ES'
		)
		expect(merged[1].sources?.akp).toMatchObject({ status: 'ok', finalMinor: 250 })
		expect(merged[1].sources?.['other-libraries']).toMatchObject({ correctionSource: 'manual', reason: 'manualFound' })
		expect(merged[1].sources?.['old-source']).toMatchObject({ status: 'ok' })
		expect(merged[1].sources?.fresh?.status).toBe('pending')
	})
})
