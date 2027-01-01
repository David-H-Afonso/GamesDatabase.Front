import { lazy, type ComponentType } from 'react'
import { isOutdated, reloadOnce } from './appVersion'

// lazy() itself accepts any component, whatever its props are.
type Load<T extends ComponentType<any>> = () => Promise<{ default: T }>

/**
 * lazy() for a part of the app that has its own file. An update removes the files of the previous
 * version, so a page left open could not open the parts it had not loaded yet: it loads the new version instead.
 */
export const lazyPart = <T extends ComponentType<any>>(load: Load<T>) =>
	lazy(async () => {
		try {
			return await load()
		} catch (error) {
			// Keep the loading state until the browser leaves the page.
			if ((await isOutdated()) && reloadOnce()) return new Promise<never>(() => {})
			throw error
		}
	})
