export const providerLabelKey = (state: string) => (state.startsWith('catalog') || ['differentRelease', 'manualFound', 'manualMissing'].includes(state) ? state : `states.${state}`)
export const adviceLabelKey = (action: string) => (['reviewGift', 'superDeal'].includes(action) ? action : `advice.${action}`)

export function formatPrice(minor: number, currency: string): string {
	const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency })
	const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2
	return formatter.format(minor / 10 ** fractionDigits)
}
