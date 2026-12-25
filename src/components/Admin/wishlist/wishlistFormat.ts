export const providerLabelKey = (state: string) => (state.startsWith('catalog') || ['differentRelease', 'manualFound', 'manualMissing'].includes(state) ? state : `states.${state}`)
export const adviceLabelKey = (action: string) => (['reviewGift', 'superDeal'].includes(action) ? action : `advice.${action}`)

export function formatPrice(minor: number, currency: string, language?: string): string {
	const formatter = new Intl.NumberFormat(language, { style: 'currency', currency })
	const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2
	return formatter.format(minor / 10 ** fractionDigits)
}

export const formatDay = (value: string, language?: string) => new Date(value).toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' })

/** Steam's wide header art; newer games may not have one at this address. */
export const steamHeaderUrl = (appId: number) => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`
