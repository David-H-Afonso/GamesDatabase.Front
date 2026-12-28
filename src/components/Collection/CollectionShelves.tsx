import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Game } from '@/models/api/Game'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getPlaylistShelves, type PlaylistShelf } from '@/services/CollectionService/PlaylistCollectionService'
import { getPlaylistGroups } from '@/services/PlaylistService/PlaylistGroupService'
import { invalidateCollection } from '@/services/CollectionService/collectionEvents'
import { matchesNameSearch } from '@/utils/nameSearch'
import { useCollectionDetails } from './collectionDetailsContext'
import { CollectionGameDetails } from './CollectionGameDetailsLazy'
import { CollectionIcon } from './CollectionIcon'
import { GameArtwork } from './GameArtwork'
import { GameTitle } from './GameTitle'
import { CollectionRail } from './CollectionRail'
import './CollectionShelves.scss'

const Shelf = ({ shelf: { playlist, games }, onOpen }: { shelf: PlaylistShelf; onOpen: (game: Game) => void }) => {
	const { t } = useTranslation()
	const path = `/playlists/${playlist.id}`,
		more = playlist.gameCount - games.length
	return (
		<section className='gdb-shelf' aria-labelledby={`gdb-shelf-${playlist.id}`}>
			<h3 id={`gdb-shelf-${playlist.id}`}>
				<Link to={path}>
					{playlist.isAutomatic && <CollectionIcon name='auto' />}
					{playlist.name}
				</Link>
				<small>{playlist.gameCount}</small>
			</h3>
			<CollectionRail className='gdb-shelf__rail' label={t('gallery.shelves.gamesIn', { name: playlist.name })}>
				{games.map((game) => (
					<GameTitle
						key={game.id}
						name={game.name}
						onOpen={() => onOpen(game)}
						tooltip='hold'
						className='gdb-shelved-cover'
						ariaLabel={t('gallery.home.openGame', { name: game.name })}>
						<GameArtwork game={game} width={200} decorative />
					</GameTitle>
				))}
				{!games.length && (
					<Link className='gdb-shelf__end' to={path}>
						<CollectionIcon name={playlist.isAutomatic ? 'filter' : 'plus'} />
						{t(playlist.isAutomatic ? 'gallery.shelves.reviewRules' : 'gallery.shelves.addGames')}
					</Link>
				)}
				{games.length > 0 && more > 0 && (
					<Link className='gdb-shelf__end' to={path} aria-label={t('gallery.shelves.openNamedList', { name: playlist.name })}>
						{t('gallery.shelves.more', { count: more })}
					</Link>
				)}
			</CollectionRail>
		</section>
	)
}

export default function CollectionShelves() {
	const { t } = useTranslation()
	const resource = useCollectionResource('playlist-shelves', getPlaylistShelves, true, true)
	const groups = useCollectionResource('playlist-shelves-groups', getPlaylistGroups, true, true)
	const [query, setQuery] = useState(''),
		[folder, setFolder] = useState<number | null>(null)
	const search = useDeferredValue(query.trim())
	const details = useCollectionDetails(),
		[localGame, setLocalGame] = useState<Game | null>(null)
	const open = (game: Game) => {
		if (details) details.open(game)
		else setLocalGame(game)
	}
	const shelves = resource.data ?? []
	const known = new Set(groups.data?.map((group) => group.id))
	const folderOf = (shelf: PlaylistShelf) => (shelf.playlist.groupId && known.has(shelf.playlist.groupId) ? shelf.playlist.groupId : 0)
	const folders = [{ id: 0, name: t('playlists.ungrouped'), sortOrder: 0 }, ...(groups.data ?? [])]
		.sort((a, b) => a.sortOrder - b.sortOrder)
		.map((group) => ({ ...group, shelves: shelves.filter((shelf) => folderOf(shelf) === group.id) }))
		.filter((group) => group.shelves.length)
	const chosen = folders.some((group) => group.id === folder) ? folder : null
	const shown = folders
		.filter((group) => chosen === null || group.id === chosen)
		.map((group) => ({ ...group, shelves: group.shelves.filter((shelf) => matchesNameSearch(shelf.playlist.name, { includeTerms: search ? [search] : [] })) }))
		.filter((group) => group.shelves.length)
	return (
		<section className='gdb-page gdb-shelves-page' aria-busy={resource.loading}>
			<div className='gdb-shelves-heading'>
				<h1>{t('gallery.shelves.title')}</h1>
				{shelves.length > 3 && (
					<label className='gdb-shelves-search'>
						<CollectionIcon name='search' />
						<input type='search' value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('gallery.shelves.find')} aria-label={t('gallery.shelves.find')} />
					</label>
				)}
			</div>
			{folders.length > 1 && (
				<div className='gdb-shelves-folders' role='group' aria-label={t('gallery.playlist.folders')}>
					{[{ id: null, name: t('gallery.shelves.all'), shelves }, ...folders].map((group) => (
						<button key={group.id ?? 'all'} type='button' aria-pressed={chosen === group.id} onClick={() => setFolder(group.id)}>
							{group.name}
							<small>{group.shelves.length}</small>
						</button>
					))}
				</div>
			)}
			{resource.error && (
				<div className='gdb-error' role='alert'>
					{t('gallery.common.loadError')}{' '}
					<button type='button' className='gdb-text-button' onClick={invalidateCollection}>
						{t('gallery.common.retry')}
					</button>
				</div>
			)}
			{resource.loading && !resource.data ? (
				<div className='gdb-shelves-loading' role='status' aria-label={t('gallery.common.loading')}>
					{[0, 1, 2].map((shelf) => (
						<div key={shelf} className='gdb-shelf'>
							<i className='gdb-skeleton' />
							<div>
								{Array.from({ length: 12 }, (_, cover) => (
									<i key={cover} className='gdb-skeleton' />
								))}
							</div>
						</div>
					))}
				</div>
			) : shown.length ? (
				shown.map((group) => (
					<div className='gdb-shelves-folder' key={group.id}>
						{folders.length > 1 && chosen === null && <h2>{group.name}</h2>}
						{group.shelves.map((shelf) => (
							<Shelf key={shelf.playlist.id} shelf={shelf} onOpen={open} />
						))}
					</div>
				))
			) : shelves.length ? (
				<p className='gdb-hint'>{t('gallery.shelves.noneFound')}</p>
			) : (
				!resource.error &&
				!resource.loading && (
					<div className='gdb-empty'>
						<CollectionIcon name='shelves' />
						<h2>{t('gallery.shelves.emptyTitle')}</h2>
						<p>{t('gallery.shelves.emptyHelp')}</p>
						<Link className='gdb-button gdb-button--primary' to='/playlists'>
							{t('gallery.shelves.viewLists')}
						</Link>
					</div>
				)
			)}
			{localGame && <CollectionGameDetails game={localGame} closeDetails={() => setLocalGame(null)} />}
		</section>
	)
}
