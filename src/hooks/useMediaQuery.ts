import { useCallback, useSyncExternalStore } from 'react'

/** Whether the window matches a media query, kept up to date. False where the browser cannot tell. */
export function useMediaQuery(query: string): boolean {
	const subscribe = useCallback(
		(changed: () => void) => {
			const media = window.matchMedia?.(query)
			media?.addEventListener?.('change', changed)
			return () => media?.removeEventListener?.('change', changed)
		},
		[query]
	)
	return useSyncExternalStore(subscribe, () => !!window.matchMedia?.(query)?.matches)
}
