import { expect, it } from 'vitest'
import { adviceLabel, shortSize } from './wishlistFormat'

it('keeps only the amount of a source size', () => {
	expect(shortSize('from 7.5/7.8 GB [Selective Download]', 'es')).toBe('7,5/7,8 GB')
	expect(shortSize('8.8~9.5 GB SELECTIVE DOWNLOAD', 'es')).toBe('8,8~9,5 GB')
	expect(shortSize('850 MB', 'es')).toBe('850 MB')
	expect(shortSize(undefined)).toBeUndefined()
})

it('names the module that already has the game, and falls back to the generic recommendation otherwise', () => {
	const sources = [{ id: 'other-libraries', name: 'Otras bibliotecas' }]
	expect(adviceLabel('available', 'other-libraries', sources)).toEqual({ key: 'admin.steam.wishlist.alreadyAvailable', name: 'Otras bibliotecas' })
	expect(adviceLabel('available', undefined, sources)).toEqual({ key: 'admin.steam.wishlist.advice.available' })
	expect(adviceLabel('wait', 'other-libraries', sources)).toEqual({ key: 'admin.steam.wishlist.advice.wait' })
})
