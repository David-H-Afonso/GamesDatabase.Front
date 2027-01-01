import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game, GameQueryParameters } from '@/models/api/Game'
import { getGames } from '@/services/GamesService/GamesService'
import GameFiltersChips from '@/components/Home/components/GameFiltersChips'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { GameArtwork } from '@/components/Collection/GameArtwork'
import { createNameSearch } from '@/utils/nameSearch'
import './GameChooserSheet.scss'

const PAGE_SIZE = 40
const LOAD_MARGIN = '300px'

interface Props {
	title: string
	subtitle?: string
	/** Already in the list: shown, but they cannot be added again. */
	presentIds: ReadonlySet<number>
	/** How many more fit; nothing when there is no limit. */
	room?: number
	busy?: boolean
	error?: string | null
	onClose: () => void
	/** Adds everything that is marked. Resolves to false when it could not be saved. */
	onAdd?: (games: Game[]) => Promise<boolean>
	/** Adds one game at a time, for lists that ask something about each of them. */
	onPick?: (game: Game) => void
}

/** Finds games of the library with its own search and filters, and adds one or several. */
export const GameChooserSheet = ({ title, subtitle, presentIds, room, busy = false, error, onClose, onAdd, onPick }: Props) => {
	const { t } = useTranslation()
	const [filters, setFilters] = useState<GameQueryParameters>({ sortBy: 'name', sortDescending: false })
	const [page, setPage] = useState(1)
	const [revision, setRevision] = useState(0)
	const [found, setFound] = useState<{ games: Game[]; total: number; more: boolean }>({ games: [], total: 0, more: false })
	const [loading, setLoading] = useState(true)
	const [failed, setFailed] = useState(false)
	const [chosen, setChosen] = useState<ReadonlyMap<number, Game>>(new Map())
	const searchInput = useRef<HTMLElement | null>(null)
	const end = useRef<HTMLDivElement>(null)
	useLayoutEffect(() => {
		searchInput.current = document.querySelector('.gdb-game-chooser input[type="search"]')
	}, [])
	useEffect(() => {
		const controller = new AbortController()
		setLoading(true)
		setFailed(false)
		getGames({ ...filters, page, pageSize: PAGE_SIZE }, controller.signal)
			.then((result) => {
				if (controller.signal.aborted) return
				setFound((current) => {
					const before = page === 1 ? [] : current.games
					const known = new Set(before.map((game) => game.id))
					return { games: [...before, ...result.data.filter((game) => !known.has(game.id))], total: result.totalCount, more: page < result.totalPages }
				})
				setLoading(false)
			})
			.catch(() => {
				if (controller.signal.aborted) return
				setFailed(true)
				setLoading(false)
			})
		return () => controller.abort()
	}, [filters, page, revision])
	const canLoad = found.more && !loading && !failed
	useEffect(() => {
		if (!canLoad || !end.current || typeof IntersectionObserver === 'undefined') return
		const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && setPage((value) => value + 1), { rootMargin: LOAD_MARGIN })
		observer.observe(end.current)
		return () => observer.disconnect()
	}, [canLoad])
	const change = (patch: Partial<GameQueryParameters>) => {
		setPage(1)
		setFilters((current) => ({ ...current, ...patch, page: undefined }))
	}
	const full = room !== undefined && chosen.size >= room
	const toggle = (game: Game) =>
		setChosen((current) => {
			const next = new Map(current)
			if (!next.delete(game.id)) next.set(game.id, game)
			return next
		})
	const save = async () => {
		if (busy || !chosen.size || !onAdd) return
		if (!(await onAdd([...chosen.values()]))) return
		setChosen(new Map())
		// The button that had the focus is now disabled: the next game starts with its name.
		searchInput.current?.focus()
	}
	const row = (game: Game) => {
		const present = presentIds.has(game.id)
		const content = (
			<>
				<span className='gdb-mini-cover'>
					<GameArtwork game={game} width={66} decorative />
				</span>
				<span className='gdb-game-chooser__name'>
					<strong>{game.name}</strong>
					<small>{[game.platformName, game.statusName].filter(Boolean).join(', ')}</small>
				</span>
				{present ? <em>{t('playlists.added')}</em> : onPick && <em>{t('playlists.add')}</em>}
			</>
		)
		return (
			<li key={game.id}>
				{onPick ? (
					<button type='button' disabled={present || busy} onClick={() => onPick(game)}>
						{content}
					</button>
				) : (
					<label data-disabled={present || (full && !chosen.has(game.id)) || undefined}>
						<input type='checkbox' checked={present || chosen.has(game.id)} disabled={present || busy || (full && !chosen.has(game.id))} onChange={() => toggle(game)} />
						{content}
					</label>
				)}
			</li>
		)
	}
	return (
		<CollectionSheet
			open
			wide
			onClose={() => !busy && onClose()}
			title={title}
			subtitle={subtitle}
			className='gdb-game-chooser'
			initialFocusRef={searchInput}
			footer={
				onAdd && (
					<>
						<button type='button' className='gdb-button' disabled={busy || !chosen.size} onClick={() => setChosen(new Map())}>
							{t('gallery.rules.clearSelection')}
						</button>
						<button type='button' className='gdb-button gdb-button--primary' disabled={busy || !chosen.size} onClick={() => void save()}>
							{busy ? t('common.saving') : chosen.size ? t('gallery.chooser.add', { count: chosen.size }) : t('playlists.add')}
						</button>
					</>
				)
			}>
			<div className='gallery-app gdb-game-chooser__filters'>
				<GameFiltersChips
					endless
					filters={filters}
					onFiltersChange={change}
					onSearchChange={(search) => change({ search: undefined, searchMetadata: false, nameSearch: search.trim() ? createNameSearch({ includeTerms: [search] }) : undefined })}
					onSortChange={(sortBy, sortDescending) => change({ sortBy, sortDescending })}
				/>
			</div>
			{error && (
				<p className='gdb-error' role='alert'>
					{error}
				</p>
			)}
			{full && (
				<p className='gdb-hint' role='status'>
					{t('gallery.chooser.full', { count: room })}
				</p>
			)}
			<ul className='gdb-game-chooser__list' aria-busy={loading}>
				{found.games.map(row)}
			</ul>
			{failed ? (
				<div className='gdb-game-chooser__status' role='alert'>
					<p>{t('gallery.common.loadError')}</p>
					<button type='button' className='gdb-button' onClick={() => setRevision((value) => value + 1)}>
						{t('gallery.common.retry')}
					</button>
				</div>
			) : (
				!found.games.length && (
					<p className='gdb-game-chooser__status' role='status'>
						{t(loading ? 'gallery.common.loading' : 'playlists.noSearchResults')}
					</p>
				)
			)}
			{canLoad && (
				<div ref={end} className='gdb-game-chooser__more'>
					<button type='button' className='gdb-text-button' onClick={() => setPage((value) => value + 1)}>
						{t('gallery.chooser.more')}
					</button>
				</div>
			)}
		</CollectionSheet>
	)
}
