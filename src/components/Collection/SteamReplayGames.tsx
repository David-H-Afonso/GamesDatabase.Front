import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService } from '@/services/SteamService/SteamService'
import type { SteamReplayGame } from '@/services/SteamService/steamReplays'
import { WishlistArt } from '@/components/Admin/wishlist/WishlistArt'
import { CollectionIcon } from './CollectionIcon'
import { CollectionSegmentedControl } from './CollectionSegmentedControl'
import { PlaylistAddSheet } from '@/components/Playlists/PlaylistAddSheet'

const PAGE = 15

interface Props {
	games: SteamReplayGame[]
	/** The GDB game of each AppID that is in the library. */
	gameIds: Record<number, number>
	title: string
	/** Suggested for a playlist made with these games. */
	playlistName: string
	/** Set while one month is chosen. */
	onWholeYear?: () => void
	onOpen: (id: number) => void
	hours: (seconds: number) => string
	share: (seconds: number) => string
}

/** The games of a year or a month: open the ones in GDB, add the others, and go to Steam from any of them. */
export function SteamReplayGames({ games, gameIds, title, playlistName, onWholeYear, onOpen, hours, share }: Props) {
	const { t } = useTranslation()
	const [limit, setLimit] = useState(PAGE)
	const [onlyAbsent, setOnlyAbsent] = useState(false)
	const [adding, setAdding] = useState<ReadonlySet<number>>(new Set())
	const [playlistOpen, setPlaylistOpen] = useState(false)
	const [notice, setNotice] = useState<{ name: string; id?: number }>()

	const name = (game: SteamReplayGame) => game.name || t('gallery.steamReplay.unnamed', { id: game.appId })
	// Steam has no page to fill the record of a game without a name, and a demo is not a game of the collection.
	const canAdd = (game: SteamReplayGame) => !gameIds[game.appId] && !game.isDemo && Boolean(game.name)
	const absent = games.filter(canAdd)
	const owned = [...new Set(games.filter((game) => !game.isDemo && gameIds[game.appId]).map((game) => gameIds[game.appId]))]
	const shown = onlyAbsent ? absent : games

	const add = async (game: SteamReplayGame) => {
		setNotice(undefined)
		setAdding((current) => new Set(current).add(game.appId))
		try {
			const added = await steamService.addStoreGame(game.appId)
			setNotice({ name: name(game), id: added.gdbGameId ?? undefined })
		} catch {
			setNotice({ name: name(game) })
		} finally {
			setAdding((current) => new Set([...current].filter((appId) => appId !== game.appId)))
		}
	}

	return (
		<section className='gdb-replay__games'>
			<div className='gdb-replay__games-heading'>
				<h2>{title}</h2>
				{onWholeYear && (
					<button type='button' className='gdb-text-button' onClick={onWholeYear}>
						{t('gallery.statistics.allYear')}
					</button>
				)}
				{owned.length > 0 && (
					<button type='button' className='gdb-text-button' onClick={() => setPlaylistOpen(true)}>
						<CollectionIcon name='playlists' />
						{t('gallery.playlist.createFrom')}
					</button>
				)}
				{(absent.length > 0 || onlyAbsent) && (
					<CollectionSegmentedControl
						label={t('gallery.steamReplay.filter')}
						value={onlyAbsent ? 'absent' : 'all'}
						options={[
							{ value: 'all', label: `${t('gallery.steamReplay.all')} (${games.length})` },
							{ value: 'absent', label: t('gallery.steamReplay.absent', { count: absent.length }) },
						]}
						onChange={(value) => {
							setLimit(PAGE)
							setOnlyAbsent(value === 'absent')
						}}
					/>
				)}
			</div>
			{playlistOpen && <PlaylistAddSheet gameIds={owned} suggestedName={playlistName} ranked leftOut={absent.length} onClose={() => setPlaylistOpen(false)} />}
			<div role='status' className='gdb-replay__added'>
				{notice &&
					(notice.id ? (
						<p>
							{t('gallery.steamReplay.added', { name: notice.name })}
							<button type='button' className='gdb-text-button' onClick={() => onOpen(notice.id!)}>
								{t('gallery.steamReplay.viewAdded')}
							</button>
						</p>
					) : (
						<p className='gdb-error'>{t('gallery.steamReplay.addError', { name: notice.name })}</p>
					))}
			</div>
			{shown.length === 0 && <p className='gdb-hint'>{t('gallery.steamReplay.noneAbsent')}</p>}
			<ol>
				{shown.slice(0, limit).map((game) => {
					const id = gameIds[game.appId]
					const store = `https://store.steampowered.com/app/${game.appId}/`
					const busy = adding.has(game.appId)
					const content = (
						<>
							<WishlistArt item={{ appId: game.appId, name: name(game), headerImageUrl: game.headerImageUrl }} />
							<span className='gdb-replay__name'>
								<strong>{name(game)}</strong>
								<small>
									{[
										!onWholeYear && t('gallery.steamReplay.sessionCount', { count: game.sessions }),
										game.isDemo && t('gallery.steamReplay.demo'),
										game.isNew && t('gallery.steamReplay.new'),
									]
										.filter(Boolean)
										.join(' · ')}
								</small>
							</span>
							<span className='gdb-replay__time'>
								<strong>{hours(game.seconds)}</strong>
								<small>{share(game.seconds)}</small>
							</span>
						</>
					)
					return (
						<li key={game.appId}>
							{id ? (
								<button type='button' className='gdb-replay__game' onClick={() => onOpen(id)}>
									{content}
								</button>
							) : (
								<a className='gdb-replay__game' href={store} target='_blank' rel='noopener noreferrer'>
									{content}
								</a>
							)}
							{canAdd(game) ? (
								<button
									type='button'
									className='gdb-replay__add'
									disabled={busy}
									aria-busy={busy}
									aria-label={t('gallery.steamReplay.addLabel', { name: name(game) })}
									onClick={() => void add(game)}>
									<CollectionIcon name={busy ? 'clock' : 'plus'} />
									<span>{t(busy ? 'gallery.steamReplay.adding' : 'gallery.steamReplay.add')}</span>
								</button>
							) : (
								<a className='gdb-replay__store' href={store} target='_blank' rel='noopener noreferrer' aria-label={t('gallery.steamReplay.openSteam', { name: name(game) })}>
									<CollectionIcon name='external' />
								</a>
							)}
						</li>
					)
				})}
			</ol>
			{shown.length > limit && (
				<button type='button' className='gdb-button gdb-stats-more' onClick={() => setLimit((current) => current + PAGE)}>
					{t('gallery.labels.loadMore')}
				</button>
			)}
		</section>
	)
}
