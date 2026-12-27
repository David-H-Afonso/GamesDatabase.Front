import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { PlaylistOptions } from '@/components/Playlists/PlaylistOptions'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getPlaylistGroups } from '@/services/PlaylistService/PlaylistGroupService'
import { getPlaylists } from '@/services/PlaylistService/PlaylistService'

const shortcutsShown = 3

/** The way from the library to the playlists: the pinned ones, then the last opened, and all of them by folder. */
export const LibraryPlaylists = () => {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const lists = useCollectionResource('library-playlists', async (signal) => {
		const [playlists, groups] = await Promise.all([getPlaylists(signal), getPlaylistGroups()])
		return { playlists, groups }
	})
	const playlists = lists.data?.playlists ?? []
	if (!playlists.length) return null
	const shortcuts = [
		...playlists.filter((playlist) => playlist.pinned),
		...playlists.filter((playlist) => !playlist.pinned && playlist.lastOpenedAt).sort((a, b) => b.lastOpenedAt!.localeCompare(a.lastOpenedAt!)),
	].slice(0, shortcutsShown)
	return (
		<nav className='gdb-library-playlists' aria-label={t('nav.playlists')}>
			{shortcuts.map((playlist) => (
				<Link key={playlist.id} to={`/playlists/${playlist.id}`} title={playlist.name}>
					{playlist.pinned && <CollectionIcon name='pin' />}
					<span>{playlist.name}</span>
				</Link>
			))}
			<label>
				<span className='sr-only'>{t('gallery.library.openPlaylist')}</span>
				<select value='' onChange={(event) => navigate(`/playlists/${event.target.value}`)}>
					<option value='' disabled>
						{t('gallery.library.openPlaylist')}
					</option>
					<PlaylistOptions playlists={playlists} groups={lists.data?.groups ?? []} />
				</select>
			</label>
		</nav>
	)
}
