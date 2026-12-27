import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSegmentedControl } from '@/components/Collection/CollectionSegmentedControl'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { isCollectionConflict } from '@/services/CollectionService/collectionEvents'
import { getPlaylistGroups } from '@/services/PlaylistService/PlaylistGroupService'
import { addPlaylistGames, getPlaylists, importPlaylist } from '@/services/PlaylistService/PlaylistService'

const NAME_LENGTH = 150

interface Props {
	/** In the order they should have in the playlist. */
	gameIds: number[]
	suggestedName?: string
	/** Offers to keep only the first ones, for lists that come in an order that matters. */
	ranked?: boolean
	/** Games of the same list that GDB does not have. */
	leftOut?: number
	/** The playlist the games are chosen from. */
	excludeId?: number
	onClose: () => void
	onAdded?: () => void
}

/** Puts several games into a new playlist or into a manual one that already exists. */
export function PlaylistAddSheet({ gameIds, suggestedName = '', ranked = false, leftOut = 0, excludeId, onClose, onAdded }: Props) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const formId = useId()
	const lists = useCollectionResource('playlist-targets', async (signal) => ({ playlists: await getPlaylists(signal), groups: await getPlaylistGroups() }))
	const [target, setTarget] = useState<'new' | 'existing'>('new')
	const [name, setName] = useState(suggestedName.slice(0, NAME_LENGTH))
	const [playlistId, setPlaylistId] = useState('')
	const [top, setTop] = useState('all')
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState<string>()
	const [done, setDone] = useState<{ id: number; message: string }>()

	const chosen = top === 'all' ? gameIds : gameIds.slice(0, Number(top))
	const tops = ranked ? [10, 25, 50].filter((count) => count < gameIds.length) : []
	const manual = lists.data?.playlists.filter((playlist) => !playlist.isAutomatic && playlist.id !== excludeId)
	const folders = [...(lists.data?.groups ?? []).map((group) => ({ id: group.id as number | null, name: group.name })), { id: null, name: t('playlists.ungrouped') }]
		.map((folder) => ({ ...folder, playlists: manual?.filter((playlist) => (playlist.groupId ?? null) === folder.id) ?? [] }))
		.filter((folder) => folder.playlists.length)

	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (saving) return
		setSaving(true)
		setError(undefined)
		try {
			if (target === 'new') {
				const created = await importPlaylist({ format: 'games-database-playlist', version: 1, name: name.trim(), games: chosen.map((gameId) => ({ gameId })) })
				setDone({ id: created.id, message: t('gallery.playlist.createdWith', { name: created.name, count: chosen.length }) })
			} else {
				const before = manual?.find((playlist) => playlist.id === Number(playlistId))?.gameCount ?? 0
				const saved = await addPlaylistGames(Number(playlistId), chosen)
				const added = Math.max(0, saved.items.length - before)
				setDone({ id: saved.id, message: t(added ? 'gallery.playlist.addedTo' : 'gallery.playlist.addedNone', { name: saved.name, count: added }) })
			}
			onAdded?.()
		} catch (failure) {
			if (isCollectionConflict(failure)) setError('playlists.nameTaken')
			else setError(target === 'existing' && (failure as { status?: number }).status === 400 ? 'gallery.playlist.noRoom' : 'gallery.common.saveError')
		} finally {
			setSaving(false)
		}
	}

	return (
		<CollectionSheet
			open
			title={t('gallery.playlist.addTo')}
			subtitle={t('gallery.common.games', { count: gameIds.length })}
			closeDisabled={saving}
			onClose={onClose}
			footer={
				done ? (
					<>
						<button type='button' className='gdb-button' onClick={onClose}>
							{t('common.close')}
						</button>
						<button
							type='button'
							className='gdb-button gdb-button--primary'
							onClick={() => {
								onClose()
								navigate(`/playlists/${done.id}`)
							}}>
							{t('gallery.playlist.openList')}
						</button>
					</>
				) : (
					<>
						<button type='button' className='gdb-button' disabled={saving} onClick={onClose}>
							{t('common.cancel')}
						</button>
						<button type='submit' form={formId} className='gdb-button gdb-button--primary' disabled={saving || (target === 'new' ? !name.trim() : !playlistId)}>
							{t(saving ? 'common.saving' : target === 'new' ? 'gallery.playlist.createWith' : 'gallery.playlist.addGames', { count: chosen.length })}
						</button>
					</>
				)
			}>
			{done ? (
				<p role='status'>
					<CollectionIcon name='check' /> {done.message}
				</p>
			) : (
				<form id={formId} className='gdb-form' onSubmit={submit}>
					<CollectionSegmentedControl
						label={t('gallery.playlist.target')}
						value={target}
						disabled={saving}
						options={[
							{ value: 'new', label: t('gallery.playlist.targetNew') },
							{ value: 'existing', label: t('gallery.playlist.targetExisting') },
						]}
						onChange={(value) => {
							setTarget(value)
							setError(undefined)
						}}
					/>
					{target === 'new' ? (
						<label>
							{t('playlists.name')}
							<input maxLength={NAME_LENGTH} value={name} onChange={(event) => setName(event.target.value)} disabled={saving} required />
						</label>
					) : lists.error ? (
						<p className='gdb-error' role='alert'>
							{t('gallery.common.loadError')}{' '}
							<button type='button' className='gdb-text-button' onClick={lists.refresh}>
								{t('gallery.common.retry')}
							</button>
						</p>
					) : manual && !manual.length ? (
						<p className='gdb-hint'>{t('gallery.playlist.noManual')}</p>
					) : (
						<label>
							{t('gallery.playlist.manualLists')}
							<select value={playlistId} onChange={(event) => setPlaylistId(event.target.value)} disabled={saving || !manual} required>
								<option value=''>{t(manual ? 'gallery.playlist.choose' : 'gallery.common.loading')}</option>
								{folders.map((folder) => (
									<optgroup key={folder.id ?? 'none'} label={folder.name}>
										{folder.playlists.map((playlist) => (
											<option key={playlist.id} value={playlist.id}>
												{`${playlist.name} (${playlist.gameCount})`}
											</option>
										))}
									</optgroup>
								))}
							</select>
						</label>
					)}
					{tops.length > 0 && (
						<CollectionSegmentedControl
							label={t('gallery.playlist.howMany')}
							value={top}
							disabled={saving}
							options={[
								{ value: 'all', label: t('gallery.playlist.howManyAll', { count: gameIds.length }) },
								...tops.map((count) => ({ value: String(count), label: t('gallery.playlist.howManyTop', { count }) })),
							]}
							onChange={setTop}
						/>
					)}
					{leftOut > 0 && <p className='gdb-hint'>{t('gallery.playlist.leftOut', { count: leftOut })}</p>}
					{error && (
						<p className='gdb-error' role='alert'>
							{t(error)}
						</p>
					)}
				</form>
			)}
		</CollectionSheet>
	)
}
