import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { GameArtwork } from '@/components/Collection/GameArtwork'
import type { PlaylistGroup, PlaylistSummary } from '@/models/api/Playlist'
import './PlaylistPicker.scss'

/** With a handful of lists everything is in view already. */
const enoughForShortcuts = 8
const recentShown = 4
const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()

interface Props {
	playlists: PlaylistSummary[]
	groups: PlaylistGroup[]
	value?: number | null
	disabled?: boolean
	onPick: (playlist: PlaylistSummary) => void
}

/** Chooses one playlist among many: a search, the pinned and last opened ones, and the rest by folder. */
export const PlaylistPicker = ({ playlists, groups, value, disabled = false, onPick }: Props) => {
	const { t } = useTranslation()
	const id = useId()
	const [query, setQuery] = useState('')
	const sections = useMemo(() => {
		const known = new Set(groups.map((group) => group.id))
		const byName = [...playlists].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
		const wanted = plain(query.trim())
		if (wanted) return [{ id: 'found', name: '', members: byName.filter((playlist) => plain(playlist.name).includes(wanted)) }]
		const shortcuts = playlists.length > enoughForShortcuts
		return [
			{ id: 'pinned', name: t('gallery.playlist.pinned'), members: shortcuts ? byName.filter((playlist) => playlist.pinned) : [] },
			{
				id: 'recent',
				name: t('gallery.playlist.recent'),
				members: shortcuts
					? playlists
							.filter((playlist) => !playlist.pinned && playlist.lastOpenedAt)
							.sort((a, b) => b.lastOpenedAt!.localeCompare(a.lastOpenedAt!))
							.slice(0, recentShown)
					: [],
			},
			...groups.map((group) => ({ id: `folder-${group.id}`, name: group.name, members: byName.filter((playlist) => playlist.groupId === group.id) })),
			{ id: 'ungrouped', name: t('playlists.ungrouped'), members: byName.filter((playlist) => !playlist.groupId || !known.has(playlist.groupId)) },
		]
	}, [groups, playlists, query, t])
	const shown = sections.filter((section) => section.members.length)
	return (
		<div className='playlist-picker'>
			<label className='gdb-search-input'>
				<CollectionIcon name='search' />
				<span className='sr-only'>{t('playlists.findPlaylist')}</span>
				<input
					type='search'
					value={query}
					placeholder={t('playlists.findPlaylist')}
					disabled={disabled}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={(event) => {
						if (event.key !== 'Enter') return
						event.preventDefault()
						if (query.trim() && shown[0]) onPick(shown[0].members[0])
					}}
				/>
			</label>
			{shown.map((section) => (
				<section key={section.id} aria-labelledby={section.name ? `${id}-${section.id}` : undefined}>
					{section.name && <h3 id={`${id}-${section.id}`}>{section.name}</h3>}
					<ul>
						{section.members.map((playlist) => (
							<li key={playlist.id}>
								<button type='button' disabled={disabled} aria-pressed={value === undefined ? undefined : value === playlist.id} onClick={() => onPick(playlist)}>
									<span className='playlist-picker__cover' aria-hidden='true'>
										{playlist.coverUrl || playlist.heroUrl ? (
											<GameArtwork game={{ name: playlist.name, cover: playlist.coverUrl, hero: playlist.heroUrl }} width={72} decorative />
										) : (
											<CollectionIcon name='playlists' />
										)}
									</span>
									<span className='playlist-picker__name'>{playlist.name}</span>
									<small>{playlist.gameCount}</small>
								</button>
							</li>
						))}
					</ul>
				</section>
			))}
			{!shown.length && (
				<p className='gdb-hint' role='status'>
					{t('gallery.playlist.noListsFound')}
				</p>
			)}
		</div>
	)
}

/** The same choice in its own sheet, for places with room only for a button. */
export const PlaylistPickerSheet = ({ title, onClose, ...picker }: Props & { title: string; onClose: () => void }) => (
	<CollectionSheet open title={title} onClose={onClose}>
		<PlaylistPicker {...picker} />
	</CollectionSheet>
)

/** A form field that shows the chosen playlist and opens the sheet to change it. */
export const PlaylistPickerField = ({ label, playlists, value, ...picker }: Props & { label: string }) => {
	const { t } = useTranslation()
	const id = useId()
	const [open, setOpen] = useState(false)
	const chosen = playlists.find((playlist) => playlist.id === value)
	return (
		<div className='playlist-picker-field'>
			<span id={id}>{label}</span>
			<button type='button' aria-labelledby={`${id} ${id}-value`} aria-haspopup='dialog' onClick={() => setOpen(true)}>
				<span id={`${id}-value`}>{chosen?.name ?? t('gallery.home.unavailable')}</span>
				{chosen && <small>{t('gallery.common.games', { count: chosen.gameCount })}</small>}
				<CollectionIcon name='down' />
			</button>
			{open && (
				<PlaylistPickerSheet
					{...picker}
					title={t('gallery.playlist.choose')}
					playlists={playlists}
					value={value}
					onClose={() => setOpen(false)}
					onPick={(playlist) => {
						setOpen(false)
						picker.onPick(playlist)
					}}
				/>
			)}
		</div>
	)
}
