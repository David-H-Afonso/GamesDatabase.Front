import type { SteamWishlistAnalysisItem, SteamWishlistItem, SteamWishlistPrice } from '@/services/SteamService/SteamService'
import { wishlistAdvice } from '../wishlistSorting'

const CSV_COLUMNS = [
	'appId',
	'name',
	'position',
	'country',
	'steamStatus',
	'steamPriceMinor',
	'steamCurrency',
	'steamDiscountPercent',
	'steamCheckedAt',
	'akpStatus',
	'akpReason',
	'akpPriceMinor',
	'akpCurrency',
	'akpMerchant',
	'akpEdition',
	'akpRegion',
	'akpUrl',
	'akpCheckedAt',
	'archivedcatalogStatus',
	'archivedcatalogReason',
	'archivedcatalogVariant',
	'archivedcatalogUrl',
	'archivedcatalogCheckedAt',
	'action',
	'score',
	'ggdealsKeyMinor',
	'ggdealsCurrency',
	'ggdealsUrl',
	'ggdealsCheckedAt',
].join(',')

/** Every saved game in the order shown, filtered or not. */
export function exportWishlist(
	format: 'json' | 'csv',
	country: string,
	sortedItems: SteamWishlistItem[],
	prices: Record<number, SteamWishlistPrice>,
	analysis: Record<number, SteamWishlistAnalysisItem>
) {
	const adviceFor = (id: number) => wishlistAdvice(prices[id], analysis[id]?.sources, analysis[id])
	const rows = sortedItems.map((item) => ({
		appId: item.appId,
		name: item.name,
		position: item.position,
		steam: prices[item.appId],
		akp: analysis[item.appId]?.sources?.akp,
		keyPrices: analysis[item.appId]?.keyPrices,
		archivedcatalog: analysis[item.appId]?.sources?.archivedcatalog,
		isDlc: analysis[item.appId]?.isDlc,
		onlineHeavy: analysis[item.appId]?.onlineHeavy,
		...adviceFor(item.appId),
	}))
	const csvCell = (value: unknown) => {
		const text = value == null ? '' : String(value)
		return `"${(/^\s*[=+\-@]|\r|\n/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
	}
	const csvRows = () =>
		rows.map(({ appId, name, position, steam, akp, keyPrices, archivedcatalog, action, score }) =>
			[
				appId,
				name,
				position,
				country,
				steam?.status,
				steam?.finalMinor,
				steam?.currency,
				steam?.discountPercent,
				steam?.checkedAt,
				akp?.status,
				akp?.reason,
				akp?.finalMinor,
				akp?.currency,
				akp?.merchant,
				akp?.edition,
				akp?.region,
				akp?.sourceUrl,
				akp?.checkedAt,
				archivedcatalog?.status,
				archivedcatalog?.reason,
				archivedcatalog?.variant,
				archivedcatalog?.sourceUrl,
				archivedcatalog?.checkedAt,
				action,
				score,
				keyPrices?.keyshopMinor,
				keyPrices?.currency,
				keyPrices?.sourceUrl,
				keyPrices?.checkedAt,
			]
				.map(csvCell)
				.join(',')
		)
	const payload =
		format === 'json'
			? JSON.stringify(
					{
						version: 1,
						exportedAt: new Date().toISOString(),
						country,
						items: rows,
					},
					null,
					2
				)
			: `\uFEFF${[CSV_COLUMNS, ...csvRows()].join('\r\n')}`
	const url = URL.createObjectURL(new Blob([payload], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' }))
	const link = document.createElement('a')
	link.href = url
	link.download = `steam-wishlist.${format}`
	link.click()
	window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
