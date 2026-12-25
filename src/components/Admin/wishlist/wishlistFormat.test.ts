import { expect, it } from 'vitest'
import { shortSize } from './wishlistFormat'

it('keeps only the amount of a archive size, as ArchivedCatalog writes it', () => {
	expect(shortSize('from 7.5/7.8 GB [Selective Download]', 'es')).toBe('7,5/7,8 GB')
	expect(shortSize('8.8~9.5 GB SELECTIVE DOWNLOAD', 'es')).toBe('8,8~9,5 GB')
	expect(shortSize('850 MB', 'es')).toBe('850 MB')
	expect(shortSize(undefined)).toBeUndefined()
})
