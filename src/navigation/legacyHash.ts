/**
 * Addresses used to carry the page after a `#` (`/#/library`). Links saved, shared or sent back by
 * Steam in that form still open the same page.
 */
export function pathFromLegacyHash(hash: string): string | null {
	// `#//host` would leave this site, so only a path of the app counts.
	return /^#\/(?![/\\])/.test(hash) ? hash.slice(1) : null
}

/** The desktop build opens a file from disk, where a page can only live after the `#`. */
export const usesHashAddresses = () => window.location.protocol === 'file:'

/** Turns an old address into the new one before the router reads it. */
export function adoptLegacyAddress(): void {
	const path = pathFromLegacyHash(window.location.hash)
	if (path) window.history.replaceState(window.history.state, '', path)
}
