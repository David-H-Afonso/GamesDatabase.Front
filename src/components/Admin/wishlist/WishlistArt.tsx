import { useState } from 'react'
import { steamHeaderUrl } from './wishlistFormat'

/** Steam header art with its space reserved; the title's initials stand in when there is none. */
export function WishlistArt({ appId, name }: { appId: number; name: string }) {
	const [failed, setFailed] = useState(false)
	const initials = name
		.split(/\s+/)
		.filter((word) => /^[\p{L}\p{N}]/u.test(word))
		.slice(0, 2)
		.map((word) => Array.from(word)[0])
		.join('')
		.toLocaleUpperCase()
	return (
		<span className='wl-art' aria-hidden='true'>
			{failed ? (
				initials
			) : (
				<img src={steamHeaderUrl(appId)} alt='' width='460' height='215' loading='lazy' decoding='async' referrerPolicy='no-referrer' onError={() => setFailed(true)} />
			)}
		</span>
	)
}
