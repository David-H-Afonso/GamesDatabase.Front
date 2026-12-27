import { useTranslation } from 'react-i18next'
import type { PlaylistGroup, PlaylistSummary } from '@/models/api/Playlist'

/** The options of a select of playlists, under their folders and by name: with many, that is how they are found. */
export const PlaylistOptions = ({ playlists, groups }: { playlists: PlaylistSummary[]; groups: PlaylistGroup[] }) => {
	const { t } = useTranslation()
	const known = new Set(groups.map((group) => group.id))
	const byName = [...playlists].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
	const folders = [
		...groups.map((group) => ({ id: group.id, name: group.name, members: byName.filter((playlist) => playlist.groupId === group.id) })),
		{ id: 0, name: t('playlists.ungrouped'), members: byName.filter((playlist) => !playlist.groupId || !known.has(playlist.groupId)) },
	].filter((folder) => folder.members.length)
	return folders.map((folder) => (
		<optgroup key={folder.id} label={folder.name}>
			{folder.members.map((playlist) => (
				<option key={playlist.id} value={playlist.id}>{`${playlist.name} (${playlist.gameCount})`}</option>
			))}
		</optgroup>
	))
}
