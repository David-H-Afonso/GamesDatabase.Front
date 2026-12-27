import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, pointerWithin, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { Modal, ConfirmDialog } from '@/components/elements'
import { useAppSelector } from '@/store/hooks'
import type { PlaylistGroup, PlaylistSummary } from '@/models/api/Playlist'
import { getPlaylistGroups, savePlaylistGroup, deletePlaylistGroup, movePlaylistToGroup, reorderPlaylistGroups } from '@/services/PlaylistService/PlaylistGroupService'
import './PlaylistLibrary.scss'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { matchesNameSearch } from '@/utils/nameSearch'
import { CollectionMenu } from '@/components/Collection/CollectionMenu'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { subscribeCollection } from '@/services/CollectionService/collectionEvents'
import { PlaylistActions, type PlaylistActionHandlers } from './PlaylistActions'
import { PlaylistFolderField } from './PlaylistFolderField'

const FolderIcon = () => (
	<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.6' aria-hidden='true'>
		<path d='M3 7V5h7l2 2h9v12H3z' />
	</svg>
)
const Grip = () => (
	<svg viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'>
		{[8, 16].flatMap((x) => [6, 12, 18].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r='1.3' />))}
	</svg>
)

const listSorts = ['manual', 'name', 'updated', 'opened'] as const
type ListSort = (typeof listSorts)[number]
/** With a handful of lists everything is in view already. */
const enoughForRecent = 8
const recentShown = 4
const opened = (playlist: PlaylistSummary) => playlist.lastOpenedAt ?? ''
const compareLists: Record<Exclude<ListSort, 'manual'>, (a: PlaylistSummary, b: PlaylistSummary) => number> = {
	name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
	updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
	opened: (a, b) => opened(b).localeCompare(opened(a)),
}

function PlaylistRow({
	playlist,
	selected,
	onSelect,
	overlay = false,
	selecting = false,
	checked = false,
	onCheck,
	actions,
	order,
	shortcut = false,
	hint,
}: {
	playlist: PlaylistSummary
	selected: boolean
	onSelect: () => void
	overlay?: boolean
	selecting?: boolean
	checked?: boolean
	onCheck?: () => void
	actions?: PlaylistActionHandlers
	order?: { onMoveUp?: () => void; onMoveDown?: () => void }
	/** A second way to a list that keeps its own place below: it cannot be dragged. */
	shortcut?: boolean
	hint?: string
}) {
	const { t } = useTranslation()
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
		id: `${shortcut ? 'shortcut' : 'playlist'}-${playlist.id}`,
		data: { groupId: playlist.groupId ?? null },
		disabled: overlay || !order,
	})
	return (
		<div
			ref={setNodeRef}
			className={`playlist-library__row${selected ? ' is-selected' : ''}${isDragging ? ' is-dragging' : ''}${overlay ? ' is-overlay' : ''}`}
			style={overlay ? undefined : { transform: CSS.Transform.toString(transform), transition }}>
			{!overlay && selecting && order && (
				<button type='button' className='playlist-library__grip' aria-label={t('playlists.dragPlaylist', { name: playlist.name })} {...attributes} {...listeners}>
					<Grip />
				</button>
			)}
			<button type='button' className='playlist-library__select' onClick={selecting ? onCheck : onSelect} aria-current={selected ? 'page' : undefined}>
				<CollectionIcon name={playlist.isAutomatic ? 'auto' : 'playlists'} />
				<span className='playlist-library__name' title={playlist.name}>
					{playlist.name}
					{hint && <em>{hint}</em>}
				</span>
				<small>
					{playlist.gameCount}
					<span className='sr-only'> {t('command.games')}</span>
				</small>
			</button>
			{!overlay && selecting && (
				<label className='playlist-library__checkbox'>
					<input type='checkbox' checked={checked} onChange={onCheck} aria-label={t('playlists.selectPlaylist', { name: playlist.name })} />
				</label>
			)}
			{!overlay && !selecting && (
				<CollectionMenu label={`${t('playlists.options')}: ${playlist.name}`} className='playlist-library__item-actions'>
					{(close) => <PlaylistActions playlist={playlist} close={close} order={order} {...actions} />}
				</CollectionMenu>
			)}
		</div>
	)
}

function GroupSection({
	group,
	playlists,
	collapsed,
	onToggle,
	onEdit,
	onDelete,
	children,
	selecting,
}: {
	group: PlaylistGroup
	playlists: PlaylistSummary[]
	collapsed: boolean
	onToggle: () => void
	onEdit: () => void
	onDelete: () => void
	children: React.ReactNode
	selecting: boolean
}) {
	const { t } = useTranslation()
	const { setNodeRef, isOver } = useDroppable({ id: `group-${group.id}`, data: { groupId: group.id || null } })
	const sortable = useSortable({ id: `folder-${group.id}`, data: { groupId: group.id }, disabled: !selecting })
	return (
		<section
			ref={(node) => {
				setNodeRef(node)
				sortable.setNodeRef(node)
			}}
			style={{ 'transform': CSS.Transform.toString(sortable.transform), 'transition': sortable.transition, '--playlist-folder-color': group.color || undefined } as CSSProperties}
			className={`playlist-library__group${isOver ? ' is-over' : ''}${sortable.isDragging ? ' is-folder-dragging' : ''}`}>
			<div className='playlist-library__group-heading'>
				<button type='button' className='playlist-library__group-toggle' onClick={onToggle} aria-expanded={!collapsed} aria-controls={`playlist-group-${group.id}`}>
					<span className={`playlist-library__chevron${collapsed ? '' : ' is-open'}`} aria-hidden='true'>
						›
					</span>
					<FolderIcon />
					<strong>{group.name}</strong>
					<span className='playlist-library__count'>{playlists.length}</span>
				</button>
				{selecting && (
					<button
						type='button'
						className='playlist-library__grip playlist-library__folder-grip'
						aria-label={t('playlists.dragGroup', { name: group.name })}
						{...sortable.attributes}
						{...sortable.listeners}>
						<Grip />
					</button>
				)}
				{group.id > 0 && (
					<CollectionMenu label={`${t('playlists.options')}: ${group.name}`} className='playlist-library__group-actions'>
						{(close) => (
							<>
								<button
									type='button'
									onClick={() => {
										close()
										onEdit()
									}}>
									<CollectionIcon name='edit' />
									{t('playlists.renameGroup', { name: group.name })}
								</button>
								<button
									type='button'
									onClick={() => {
										close()
										onDelete()
									}}>
									<CollectionIcon name='trash' />
									{t('playlists.deleteGroup', { name: group.name })}
								</button>
							</>
						)}
					</CollectionMenu>
				)}
			</div>
			{!collapsed && (
				<div className='playlist-library__group-body' id={`playlist-group-${group.id}`}>
					{children}
					{!playlists.length && <p className='playlist-library__empty-group'>{t('playlists.dropHere')}</p>}
				</div>
			)}
		</section>
	)
}

interface LibraryProps {
	playlists: PlaylistSummary[]
	selectedId: number | null
	loading?: boolean
	moveRequest?: { id: number }
	onCreate?: () => void
	onImport?: () => void
	onSelect: (id: number) => void
	onRefresh: () => Promise<unknown>
	onReorder: (ids: number[]) => Promise<unknown>
	/** Moving is resolved here; the rest belongs to the page. */
	actions?: Omit<PlaylistActionHandlers, 'onMove'>
}
export default function PlaylistLibrary(props: LibraryProps) {
	const userId = useAppSelector((state) => state.auth.user?.id)
	return <PlaylistLibraryContent key={userId ?? 'anonymous'} {...props} />
}

const isPhone = () => window.matchMedia('(max-width: 650px)').matches

function PlaylistLibraryContent({ playlists, selectedId, loading, moveRequest, onCreate, onImport, onSelect, onRefresh, onReorder, actions }: LibraryProps) {
	const { t } = useTranslation()
	const [params, setParams] = useSearchParams(),
		focusedFolder = Number(params.get('folder')) || null
	const userId = useAppSelector((state) => state.auth.user?.id)
	const [groups, setGroups] = useState<PlaylistGroup[]>([])
	const [libraryExpanded, setLibraryExpanded] = useState(() => !isPhone())
	const [collapsed, setCollapsed] = useState<number[]>(() => {
		try {
			const saved: unknown = JSON.parse(localStorage.getItem(`gdb.playlist-groups.${userId}`) ?? '[]')
			return Array.isArray(saved) ? saved.filter((id): id is number => Number.isSafeInteger(id) && id >= 0) : []
		} catch {
			return []
		}
	})
	const [sort, setSort] = useState<ListSort>(() => {
		try {
			return listSorts.find((value) => value === localStorage.getItem(`gdb.playlist-sort.${userId}`)) ?? 'manual'
		} catch {
			return 'manual'
		}
	})
	const changeSort = (value: ListSort) => {
		setSort(value)
		try {
			localStorage.setItem(`gdb.playlist-sort.${userId}`, value)
		} catch {
			/* Storage is optional. */
		}
	}
	const [activeId, setActiveId] = useState<number | null>(null)
	const [editor, setEditor] = useState<PlaylistGroup | 'new' | null>(null)
	const [name, setName] = useState('')
	const [color, setColor] = useState<string | null>(null)
	const groupSaving = useRef(false)
	const [deleting, setDeleting] = useState<PlaylistGroup | null>(null)
	const [moving, setMoving] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [query, setQuery] = useState('')
	const [selecting, setSelecting] = useState(false)
	const [checkedIds, setCheckedIds] = useState<number[]>([])
	const [destination, setDestination] = useState<number | null>(null)
	const [directMove, setDirectMove] = useState<number | null>(null)
	const [directDestination, setDirectDestination] = useState<number | null>(null)
	const [directError, setDirectError] = useState(false)
	const directSelect = useRef<HTMLSelectElement>(null),
		directBusy = useRef(false)
	const [activeFolderId, setActiveFolderId] = useState<number | null>(null)
	const [localPlaylists, setLocalPlaylists] = useState(playlists)
	const snapshot = useRef(playlists)
	const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
	useEffect(() => {
		setLocalPlaylists(playlists)
	}, [playlists])
	useEffect(() => {
		void getPlaylistGroups()
			.then(setGroups)
			.catch(() => setError(t('playlists.groupsLoadError')))
	}, [t])
	// Folders can also be made from the editor of a playlist.
	useEffect(
		() =>
			subscribeCollection(() => {
				void getPlaylistGroups()
					.then(setGroups)
					.catch(() => {
						/* The folders on screen stay. */
					})
			}),
		[]
	)
	useEffect(() => {
		try {
			localStorage.setItem(`gdb.playlist-groups.${userId}`, JSON.stringify(collapsed))
		} catch {
			/* Storage is optional. */
		}
	}, [collapsed, userId])
	const active = localPlaylists.find((playlist) => playlist.id === activeId)
	const sections = [{ id: 0, name: t('playlists.ungrouped'), sortOrder: 0 }, ...groups].sort((a, b) =>
		sort === 'name' && a.id && b.id ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) : a.sortOrder - b.sortOrder
	)
	const groupOf = (playlist: PlaylistSummary) => groups.find((group) => group.id === playlist.groupId)?.name
	const sorted = sort === 'manual' ? localPlaylists : [...localPlaylists].sort(compareLists[sort])
	const found = sorted.filter((playlist) =>
		matchesNameSearch(`${playlist.name} · ${playlist.description ?? ''} · ${groupOf(playlist) ?? t('playlists.ungrouped')}`, { includeTerms: query ? [query] : [] })
	)
	// The latest first, whatever their folder: folders would hide what the order is meant to show.
	const flat = sort === 'updated' || sort === 'opened'
	const shortcuts = !query && !selecting && !focusedFolder
	const pinned = shortcuts ? sorted.filter((playlist) => playlist.pinned) : []
	const recent =
		shortcuts && sort !== 'opened' && localPlaylists.length > enoughForRecent
			? localPlaylists
					.filter((playlist) => playlist.lastOpenedAt && !playlist.pinned)
					.sort(compareLists.opened)
					.slice(0, recentShown)
			: []
	const askMove = (playlist: Pick<PlaylistSummary, 'id' | 'groupId'>) => {
		setDirectMove(playlist.id)
		setDirectDestination(playlist.groupId ?? null)
		setDirectError(false)
	}
	const rowProps = (playlist: PlaylistSummary) => ({
		playlist,
		selected: playlist.id === selectedId,
		selecting,
		checked: checkedIds.includes(playlist.id),
		onCheck: () => setCheckedIds((ids) => (ids.includes(playlist.id) ? ids.filter((id) => id !== playlist.id) : [...ids, playlist.id])),
		onSelect: () => {
			onSelect(playlist.id)
			// On a phone the open list pushes the playlist below it.
			if (isPhone()) {
				setLibraryExpanded(false)
				window.scrollTo({ top: 0 })
			}
		},
		actions: { ...actions, onMove: askMove },
	})
	useEffect(() => {
		if (focusedFolder) setLibraryExpanded(true)
	}, [focusedFolder])
	useEffect(() => {
		if (moveRequest) {
			askMove({ id: moveRequest.id, groupId: localPlaylists.find((playlist) => playlist.id === moveRequest.id)?.groupId })
		}
	}, [moveRequest])
	useEffect(() => {
		if (directMove !== null) directSelect.current?.focus()
	}, [directMove])
	const moveList = async (id: number, delta: number) => {
		const source = localPlaylists.find((value) => value.id === id),
			siblings = localPlaylists.filter((value) => (value.groupId ?? null) === (source?.groupId ?? null)),
			from = siblings.findIndex((value) => value.id === id),
			target = siblings[from + delta]
		if (moving || !target) return
		const next = arrayMove(
				localPlaylists,
				localPlaylists.findIndex((value) => value.id === id),
				localPlaylists.findIndex((value) => value.id === target.id)
			),
			previous = localPlaylists
		setLocalPlaylists(next)
		setMoving(true)
		setError(null)
		try {
			await onReorder(next.map((value) => value.id))
			await onRefresh()
		} catch {
			setLocalPlaylists(previous)
			setError(t('common.reorderError'))
		} finally {
			setMoving(false)
		}
	}
	const addGroup = (group: PlaylistGroup) => setGroups((current) => (current.some((value) => value.id === group.id) ? current : [...current, group]))
	const openEditor = (group: PlaylistGroup | 'new') => {
		setEditor(group)
		setName(group === 'new' ? '' : group.name)
		setColor(group === 'new' ? null : (group.color ?? null))
		setError(null)
	}
	const finishDrag = async ({ active, over }: DragEndEvent) => {
		setActiveId(null)
		setActiveFolderId(null)
		if (!over || moving) return
		if (String(active.id).startsWith('folder-')) {
			const from = sections.findIndex((group) => `folder-${group.id}` === active.id)
			const to = sections.findIndex((group) => `folder-${group.id}` === over.id)
			if (from < 0 || to < 0 || from === to) return
			const next = arrayMove(sections, from, to)
			const origin = next.findIndex((group) => group.id === 0)
			setGroups(next.map((group, index) => ({ ...group, sortOrder: index - origin })).filter((group) => group.id !== 0))
			setMoving(true)
			setError(null)
			try {
				await reorderPlaylistGroups(next.map((group) => group.id))
			} catch {
				setGroups(groups)
				setError(t('common.reorderError'))
			} finally {
				setMoving(false)
			}
			return
		}
		const id = Number(String(active.id).replace('playlist-', ''))
		const targetPlaylist = localPlaylists.find((playlist) => `playlist-${playlist.id}` === over.id)
		const groupId = targetPlaylist ? (targetPlaylist.groupId ?? null) : (over.data.current?.groupId ?? null)
		const source = localPlaylists.find((playlist) => playlist.id === id)
		if (!source || active.id === over.id) return
		let next = [...localPlaylists]
		if (targetPlaylist)
			next = arrayMove(
				next,
				next.findIndex((playlist) => playlist.id === id),
				next.findIndex((playlist) => playlist.id === targetPlaylist.id)
			)
		else {
			next = next.filter((playlist) => playlist.id !== id)
			next.push(source)
		}
		next = next.map((playlist) => (playlist.id === id ? { ...playlist, groupId } : playlist))
		setLocalPlaylists(next)
		setMoving(true)
		setError(null)
		try {
			if ((source.groupId ?? null) !== groupId)
				await movePlaylistToGroup(
					id,
					groupId,
					next.map((playlist) => playlist.id)
				)
			else await onReorder(next.map((playlist) => playlist.id))
			await onRefresh()
		} catch {
			setLocalPlaylists(snapshot.current)
			setError(t('common.reorderError'))
		} finally {
			setMoving(false)
		}
	}
	return (
		<aside className={`playlist-library ${selecting ? 'is-organizing' : ''}`} aria-busy={loading}>
			<Link className='gdb-playlist-shelves-link' to='/shelves'>
				<CollectionIcon name='playlists' />
				<span>{t('gallery.shelves.title')}</span>
			</Link>
			<header className='playlist-library__header'>
				<button
					type='button'
					className='playlist-library__collapse'
					aria-expanded={libraryExpanded}
					aria-controls='playlist-library-content'
					disabled={moving || activeId !== null || activeFolderId !== null}
					onClick={(event) => {
						event.currentTarget.focus()
						setLibraryExpanded((value) => !value)
					}}>
					<CollectionIcon name='folder' />
					<h2>
						<span className='playlist-library__desktop-title'>{t('playlists.title')}</span>
						<span className='playlist-library__mobile-title'>{t('gallery.playlist.folders')}</span>
					</h2>
					<CollectionIcon name='down' />
				</button>
			</header>
			<div id='playlist-library-content' hidden={!libraryExpanded}>
				<div className='playlist-library__header-actions'>
					{onCreate && (
						<button type='button' className='gdb-button playlist-library__new' onClick={onCreate}>
							<CollectionIcon name='plus' />
							{t('playlists.new')}
						</button>
					)}
					<CollectionMenu label={t('gallery.playlist.libraryActions')} disabled={moving}>
						{(close) => (
							<>
								<button
									type='button'
									onClick={() => {
										close()
										openEditor('new')
									}}>
									<CollectionIcon name='folder' />
									{t('playlists.newGroup')}
								</button>
								<button
									type='button'
									onClick={() => {
										close()
										setSelecting(true)
										setCheckedIds([])
									}}>
									<CollectionIcon name='select' />
									{t('gallery.playlist.organizeLists')}
								</button>
								{onImport && (
									<button
										type='button'
										onClick={() => {
											close()
											onImport()
										}}>
										<CollectionIcon name='download' />
										{t('playlists.import')}
									</button>
								)}
							</>
						)}
					</CollectionMenu>
				</div>
				{focusedFolder && (
					<button
						type='button'
						className='gdb-text-button'
						onClick={() =>
							setParams((current) => {
								current.delete('folder')
								return current
							})
						}>
						<CollectionIcon name='back' />
						{t('playlists.collection')}
					</button>
				)}
				<label className='playlist-library__search'>
					<CollectionIcon name='search' />
					<input
						type='search'
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={t('playlists.findPlaylist')}
						aria-label={t('playlists.findPlaylist')}
					/>
				</label>
				<label className='playlist-library__sort'>
					<CollectionIcon name='sort' />
					<span className='sr-only'>{t('gallery.playlist.sortLists')}</span>
					<select value={sort} onChange={(event) => changeSort(event.target.value as ListSort)}>
						<option value='manual'>{t('gallery.playlist.sortManual')}</option>
						<option value='name'>{t('gallery.playlist.sortName')}</option>
						<option value='updated'>{t('gallery.playlist.sortUpdated')}</option>
						<option value='opened'>{t('gallery.playlist.sortOpened')}</option>
					</select>
				</label>
				{loading && !localPlaylists.length && (
					<p className='playlist-library__save-status' role='status'>
						{t('gallery.common.loading')}
					</p>
				)}
				{error && (
					<p role='alert' className='playlist-library__error'>
						{error}
					</p>
				)}
				{selecting && (
					<div className='playlist-library__move'>
						<span>{t('playlists.selectedLists', { count: checkedIds.length })}</span>
						<PlaylistFolderField label={t('playlists.moveToGroup')} groups={groups} value={destination} onChange={setDestination} onCreated={addGroup} disabled={moving} />
						<button
							type='button'
							disabled={moving || checkedIds.length === 0}
							onClick={async () => {
								setMoving(true)
								setError(null)
								try {
									for (const id of checkedIds) await movePlaylistToGroup(id, destination)
									setCheckedIds([])
									await onRefresh()
								} catch {
									setError(t('playlists.groupSaveError'))
									await onRefresh()
								} finally {
									setMoving(false)
								}
							}}>
							{t('playlists.moveSelected')}
						</button>
						<button type='button' disabled={moving} onClick={() => setSelecting(false)}>
							{t('gallery.playlist.doneOrganizing')}
						</button>
					</div>
				)}
				<DndContext
					sensors={sensors}
					modifiers={[restrictToVerticalAxis]}
					collisionDetection={(args) => {
						if (String(args.active.id).startsWith('folder-'))
							return closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((container) => String(container.id).startsWith('folder-')) })
						const hits = pointerWithin(args).filter((hit) => !String(hit.id).startsWith('folder-'))
						const rows = hits.filter((hit) => String(hit.id).startsWith('playlist-'))
						return rows.length
							? rows
							: hits.length
								? hits
								: closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((container) => !String(container.id).startsWith('folder-')) })
					}}
					onDragStart={({ active }) => {
						snapshot.current = localPlaylists
						if (String(active.id).startsWith('folder-')) setActiveFolderId(Number(String(active.id).replace('folder-', '')))
						else setActiveId(Number(String(active.id).replace('playlist-', '')))
					}}
					onDragCancel={() => {
						setActiveId(null)
						setActiveFolderId(null)
					}}
					onDragEnd={(event) => void finishDrag(event)}>
					<SortableContext
						items={sections.filter((group) => group.id !== 0 || localPlaylists.some((playlist) => !playlist.groupId)).map((group) => `folder-${group.id}`)}
						strategy={verticalListSortingStrategy}>
						<div className='playlist-library__sections'>
							{(
								[
									['pin', 'gallery.playlist.pinned', pinned],
									['clock', 'gallery.playlist.recent', recent],
								] as const
							).map(
								([icon, title, members]) =>
									members.length > 0 && (
										<section key={title} className='playlist-library__group playlist-library__shortcuts'>
											<h3>
												<CollectionIcon name={icon} />
												{t(title)}
											</h3>
											{members.map((playlist) => (
												<PlaylistRow key={playlist.id} {...rowProps(playlist)} shortcut />
											))}
										</section>
									)
							)}
							{flat && !focusedFolder && (
								<section className='playlist-library__group'>
									{found.map((playlist) => (
										<PlaylistRow key={playlist.id} {...rowProps(playlist)} hint={groupOf(playlist)} />
									))}
								</section>
							)}
							{query && !found.length && <p className='playlist-library__empty-group'>{t('gallery.playlist.noListsFound')}</p>}
							{sections.map((group) => {
								if (flat && !focusedFolder) return null
								if (focusedFolder && !query && group.id !== focusedFolder) return null
								const members = found.filter((playlist) => (playlist.groupId ?? 0) === group.id)
								if (group.id === 0 && !members.length) return null
								if (query && !members.length) return null
								return (
									<GroupSection
										key={group.id}
										group={group}
										playlists={members}
										selecting={selecting && sort === 'manual'}
										collapsed={!query && group.id !== focusedFolder && collapsed.includes(group.id)}
										onToggle={() => setCollapsed((current) => (current.includes(group.id) ? current.filter((id) => id !== group.id) : [...current, group.id]))}
										onEdit={() => openEditor(group)}
										onDelete={() => setDeleting(group)}>
										<SortableContext items={members.map((playlist) => `playlist-${playlist.id}`)} strategy={verticalListSortingStrategy}>
											{members.map((playlist) => (
												<PlaylistRow
													key={playlist.id}
													{...rowProps(playlist)}
													order={
														sort === 'manual'
															? {
																	onMoveUp: !query && !moving && members.indexOf(playlist) > 0 ? () => void moveList(playlist.id, -1) : undefined,
																	onMoveDown: !query && !moving && members.indexOf(playlist) < members.length - 1 ? () => void moveList(playlist.id, 1) : undefined,
																}
															: undefined
													}
												/>
											))}
										</SortableContext>
									</GroupSection>
								)
							})}
						</div>
					</SortableContext>
					{createPortal(
						<DragOverlay adjustScale={false} dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
							{activeFolderId !== null ? (
								<div className='playlist-library__folder-overlay'>
									<FolderIcon />
									<strong>{sections.find((group) => group.id === activeFolderId)?.name}</strong>
								</div>
							) : (
								active && <PlaylistRow playlist={active} selected={false} onSelect={() => {}} overlay />
							)}
						</DragOverlay>,
						document.body
					)}
				</DndContext>
				{moving && (
					<p role='status' className='playlist-library__save-status'>
						{t('common.saving')}
					</p>
				)}
			</div>
			<CollectionSheet
				open={directMove !== null}
				onClose={() => {
					if (!moving) setDirectMove(null)
				}}
				title={t('gallery.playlist.move')}
				subtitle={localPlaylists.find((playlist) => playlist.id === directMove)?.name}
				className='gdb-playlist-move-sheet'
				footer={
					<>
						<button type='button' className='gdb-button' disabled={moving} onClick={() => setDirectMove(null)}>
							{t('common.cancel')}
						</button>
						<button
							type='submit'
							form='gdb-move-playlist'
							className='gdb-button gdb-button--primary'
							disabled={moving || !localPlaylists.some((playlist) => playlist.id === directMove)}>
							{t(moving ? 'common.saving' : 'gallery.playlist.confirmMove')}
							<CollectionIcon name='folder' />
						</button>
					</>
				}>
				<form
					id='gdb-move-playlist'
					className='gdb-form'
					onSubmit={async (event) => {
						event.preventDefault()
						if (directMove === null || moving || directBusy.current || !localPlaylists.some((playlist) => playlist.id === directMove)) return
						directBusy.current = true
						setMoving(true)
						setDirectError(false)
						try {
							await movePlaylistToGroup(directMove, directDestination)
							await onRefresh()
							setDirectMove(null)
						} catch {
							setDirectError(true)
						} finally {
							directBusy.current = false
							setMoving(false)
						}
					}}>
					<PlaylistFolderField
						label={t('playlists.moveToGroup')}
						groups={groups}
						value={directDestination}
						onChange={setDirectDestination}
						onCreated={addGroup}
						disabled={moving}
						selectRef={directSelect}
					/>
					{directError && (
						<p className='gdb-error' role='alert'>
							{t('playlists.groupSaveError')}
						</p>
					)}
				</form>
			</CollectionSheet>
			<Modal isOpen={editor !== null} onClose={() => setEditor(null)} closeDisabled={moving} title={editor === 'new' ? t('playlists.newGroup') : t('common.edit')} maxWidth='420px'>
				<form
					className='playlist-form'
					onSubmit={async (event) => {
						event.preventDefault()
						if (moving || groupSaving.current || !editor || !name.trim()) return
						groupSaving.current = true
						setMoving(true)
						setError(null)
						try {
							const saved = await savePlaylistGroup(name.trim(), editor === 'new' ? undefined : editor.id, color)
							setGroups((current) => (current.some((group) => group.id === saved.id) ? current.map((group) => (group.id === saved.id ? saved : group)) : [...current, saved]))
							setEditor(null)
						} catch {
							setError(t('playlists.groupSaveError'))
						} finally {
							groupSaving.current = false
							setMoving(false)
						}
					}}>
					<label>
						{t('playlists.groupName')}
						<input value={name} maxLength={150} onChange={(event) => setName(event.target.value)} placeholder={t('playlists.groupExample')} disabled={moving} required autoFocus />
					</label>
					<div className='playlist-folder-color'>
						<label>
							{t('gallery.playlist.folderColor')}
							<input type='color' value={color ?? '#6d86b8'} onChange={(event) => setColor(event.target.value)} disabled={moving} />
						</label>
						<button type='button' className='gdb-button' disabled={moving || color === null} onClick={() => setColor(null)}>
							{t('gallery.playlist.folderUseDefaultColor')}
						</button>
					</div>
					{error && <p role='alert'>{error}</p>}
					<div className='playlist-form__actions'>
						<button type='button' className='playlist-button playlist-button--quiet' disabled={moving} onClick={() => setEditor(null)}>
							{t('common.cancel')}
						</button>
						<button type='submit' className='playlist-button playlist-button--primary' disabled={moving}>
							{t('common.save')}
						</button>
					</div>
				</form>
			</Modal>
			<ConfirmDialog
				isOpen={deleting !== null}
				title={t('playlists.deleteGroup', { name: deleting?.name })}
				message={t('playlists.deleteGroupHint')}
				onCancel={() => setDeleting(null)}
				onConfirm={async () => {
					if (!deleting) return
					try {
						await deletePlaylistGroup(deleting.id)
						setGroups(await getPlaylistGroups())
						await onRefresh()
						setDeleting(null)
					} catch {
						setError(t('playlists.groupSaveError'))
					}
				}}
			/>
		</aside>
	)
}
