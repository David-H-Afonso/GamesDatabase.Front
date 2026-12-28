import { useState } from 'react'
import './UserAvatar.scss'

interface Props {
	user?: { username: string; avatarUrl?: string | null; steamAvatarUrl?: string | null } | null
	size?: number
}

/** The photo of an account: its own, the one from Steam or its initial. The name is always written next to it. */
export const UserAvatar = ({ user, size = 40 }: Props) => {
	const photo = user?.avatarUrl || user?.steamAvatarUrl
	const [broken, setBroken] = useState<string>()
	return (
		<span className='gdb-avatar' style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden='true'>
			{photo && broken !== photo ? <img src={photo} alt='' onError={() => setBroken(photo)} /> : Array.from(user?.username ?? '')[0]?.toLocaleUpperCase()}
		</span>
	)
}
