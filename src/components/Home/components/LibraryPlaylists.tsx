import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { PlaylistPickerSheet } from '@/components/Playlists/PlaylistPicker'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { libraryPlaylistPath } from '@/utils/libraryPlaylistPath'
import { getPlaylistGroups } from '@/services/PlaylistService/PlaylistGroupService'
import { getPlaylists, recordPlaylistOpened } from '@/services/PlaylistService/PlaylistService'

/** Two fit next to the button on any phone: with two pinned ones nothing here ever moves. */
const shortcutsShown = 2

/** The playlists that can filter the library: the pinned ones, then the last opened, and all of them by folder. */
export const LibraryPlaylists = ({ current }: { current?: number }) => {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const [open, setOpen] = useState(false)
	const lists = useCollectionResource('library-playlists', async (signal) => {
		const [playlists, groups] = await Promise.all([getPlaylists(signal), getPlaylistGroups()])
		return { playlists, groups }
	})
	useEffect(() => {
		if (current) void recordPlaylistOpened(current).catch(() => {})
	}, [current])
	const playlists = lists.data?.playlists ?? []
	if (!playlists.length && !current) return null
	const applied = playlists.find((playlist) => playlist.id === current)
	const shortcuts = [
		...playlists.filter((playlist) => playlist.pinned),
		...playlists.filter((playlist) => !playlist.pinned && playlist.lastOpenedAt).sort((a, b) => b.lastOpenedAt!.localeCompare(a.lastOpenedAt!)),
	].slice(0, shortcutsShown)
	return (
		<>
			<nav className='gdb-library-playlists' aria-label={t('nav.playlists')}>
				{shortcuts.map((playlist) => (
					<Link key={playlist.id} to={libraryPlaylistPath(playlist.id)} aria-current={playlist.id === current || undefined} title={playlist.name}>
						{playlist.pinned && <CollectionIcon name='pin' />}
						<span>{playlist.name}</span>
					</Link>
				))}
				<button type='button' aria-haspopup='dialog' onClick={() => setOpen(true)}>
					<CollectionIcon name='playlists' />
					{t('gallery.library.openPlaylist')}
				</button>
				{open && (
					<PlaylistPickerSheet
						title={t('gallery.library.openPlaylist')}
						playlists={playlists}
						groups={lists.data?.groups ?? []}
						value={current}
						onClose={() => setOpen(false)}
						onPick={(playlist) => {
							setOpen(false)
							navigate(libraryPlaylistPath(playlist.id))
						}}
					/>
				)}
			</nav>
			{current && (
				<div className='gdb-library-playlist' role='group' aria-label={t('gallery.library.playlistApplied')}>
					<CollectionIcon name='playlists' />
					<strong title={applied?.name}>{applied?.name ?? (lists.loading ? '…' : t('gallery.home.unavailable'))}</strong>
					<Link to={`/playlists/${current}`}>
						<span>{t('gallery.library.openInPlaylists')}</span>
						<CollectionIcon name='arrow' />
					</Link>
					<Link to='/library'>
						<span>{t('gallery.library.wholeLibrary')}</span>
						<CollectionIcon name='close' />
					</Link>
				</div>
			)}
		</>
	)
}
