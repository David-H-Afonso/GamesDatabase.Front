import { Navigate } from 'react-router-dom'
import { useAppSelector } from '@/store/hooks'
import { SteamWishlistPanel } from './SteamWishlistPanel'

/** The Steam wishlist on its own page: a price table needs the whole width. */
export default function WishlistPage() {
	const linked = useAppSelector((state) => !!state.auth.user?.steamId)
	if (!linked) return <Navigate to='/admin/steam' replace />
	return (
		<div className='gdb-page wl-page'>
			<SteamWishlistPanel />
		</div>
	)
}
