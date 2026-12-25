export const providerLabelKey = (state: string) => (state.startsWith('catalog') || ['differentRelease', 'manualFound', 'manualMissing'].includes(state) ? state : `states.${state}`)
export const adviceLabelKey = (action: string) => (['reviewGift', 'superDeal'].includes(action) ? action : `advice.${action}`)

export function formatPrice(minor: number, currency: string, language?: string): string {
	const formatter = new Intl.NumberFormat(language, { style: 'currency', currency })
	const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2
	return formatter.format(minor / 10 ** fractionDigits)
}

export const formatDay = (value: string, language?: string) => new Date(value).toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' })

/** A archive size without its "from" or its "Selective Download", in the language's number format. */
export const shortSize = (size?: string, language?: string) =>
	size
		?.replace(/^from\s+/i, '')
		.replace(/\s*\[?selective download\]?\s*$/i, '')
		.replace(/\d+[.,]\d+/g, (value) => Number(value.replace(',', '.')).toLocaleString(language, { maximumFractionDigits: 1 }))

/** Steam's wide header art; newer games may not have one at this address. */
export const steamHeaderUrl = (appId: number) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`
