import type {
	SteamWishlistAnalysisItem,
	SteamWishlistBrowserObservation,
	SteamWishlistItem,
	SteamWishlistPrice,
	SteamWishlistSource,
} from '@/services/SteamService/SteamService'
import { wishlistAdvice } from '../wishlistSorting'

const FIXED_COLUMNS = [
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
]

/** Every saved game in the order shown, filtered or not. Each loaded source adds its own columns. */
export function exportWishlist(
	format: 'json' | 'csv',
	country: string,
	sortedItems: SteamWishlistItem[],
	prices: Record<number, SteamWishlistPrice>,
	analysis: Record<number, SteamWishlistAnalysisItem>,
	sources: SteamWishlistSource[] = []
) {
	const adviceFor = (id: number) => wishlistAdvice(prices[id], analysis[id]?.sources, analysis[id])
	const rows = sortedItems.map((item) => {
		const itemSources = analysis[item.appId]?.sources
		const known: Record<string, SteamWishlistBrowserObservation> = {}
		for (const [id, source] of Object.entries(itemSources ?? {})) if (id !== 'akp' && source) known[id] = source
		return {
			appId: item.appId,
			name: item.name,
			position: item.position,
			steam: prices[item.appId],
			akp: itemSources?.akp,
			sources: known,
			isDlc: analysis[item.appId]?.isDlc,
			onlineHeavy: analysis[item.appId]?.onlineHeavy,
			keyPrices: analysis[item.appId]?.keyPrices,
			...adviceFor(item.appId),
		}
	})
	const moduleIds = [...new Set([...sources.map((source) => source.id), ...rows.flatMap((row) => Object.keys(row.sources))])]
	const moduleColumns = moduleIds.flatMap((id) => [`${id}Status`, `${id}Reason`, `${id}Badge`, `${id}Size`, `${id}Url`, `${id}CheckedAt`])
	const columns = [
		...FIXED_COLUMNS,
		...moduleColumns,
		'action',
		'score',
		'ggdealsKeyMinor',
		'ggdealsCurrency',
		'ggdealsUrl',
		'ggdealsCheckedAt',
	].join(',')
	const csvCell = (value: unknown) => {
		const text = value == null ? '' : String(value)
		return `"${(/^\s*[=+\-@]|\r|\n/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
	}
	const csvRows = () =>
		rows.map(({ appId, name, position, steam, akp, keyPrices, sources: itemSources, action, score }) =>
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
				...moduleIds.flatMap((id) => {
					const source = itemSources[id]
					return [source?.status, source?.reason, source?.badgeId, source?.size, source?.sourceUrl, source?.checkedAt]
				}),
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
			: `\uFEFF${[columns, ...csvRows()].join('\r\n')}`
	const url = URL.createObjectURL(new Blob([payload], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' }))
	const link = document.createElement('a')
	link.href = url
	link.download = `steam-wishlist.${format}`
	link.click()
	window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
