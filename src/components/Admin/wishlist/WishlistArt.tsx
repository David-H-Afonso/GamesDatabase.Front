import { useState } from 'react'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import { steamHeaderUrl } from './wishlistFormat'

/** Steam header art with its space reserved; the title's initials stand in when there is none. */
export function WishlistArt({ item: { appId, name, headerImageUrl } }: { item: Pick<SteamWishlistItem, 'appId' | 'name' | 'headerImageUrl'> }) {
	const src = headerImageUrl || steamHeaderUrl(appId)
	const [failed, setFailed] = useState<string>()
	const initials = name
		.split(/\s+/)
		.filter((word) => /^[\p{L}\p{N}]/u.test(word))
		.slice(0, 2)
		.map((word) => Array.from(word)[0])
		.join('')
		.toLocaleUpperCase()
	return (
		<span className='wl-art' aria-hidden='true'>
			{failed === src ? initials : <img src={src} alt='' width='460' height='215' loading='lazy' decoding='async' referrerPolicy='no-referrer' onError={() => setFailed(src)} />}
		</span>
	)
}
