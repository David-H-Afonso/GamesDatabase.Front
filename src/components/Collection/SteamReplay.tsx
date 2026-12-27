import { useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getSteamReplays, importSteamReplays, type SteamReplayGame, type SteamReplayImportResult } from '@/services/SteamService/steamReplays'
import { getGameById } from '@/services/GamesService/GamesService'
import type { Game } from '@/models/api/Game'
import { WishlistArt } from '@/components/Admin/wishlist/WishlistArt'
import { collectionLocale, collectionMonth, formatCollectionDate, formatCollectionNumber } from '@/utils/collectionFormatting'
import { CollectionIcon } from './CollectionIcon'
import { CollectionSegmentedControl } from './CollectionSegmentedControl'
import './SteamReplay.scss'

const PAGE = 15

/** The yearly summaries that Steam gives, kept in GDB. */
export function SteamReplay({ onOpen }: { onOpen: (game: Game) => void }) {
	const { t, i18n } = useTranslation()
	const steamId = useAppSelector((state) => state.auth.user?.steamId)
	const [params, setParams] = useSearchParams()
	const resource = useCollectionResource('steam-replays', getSteamReplays)
	const [importing, setImporting] = useState(false)
	const [results, setResults] = useState<SteamReplayImportResult[]>()
	const [error, setError] = useState<'importError' | 'openError'>()
	const [limit, setLimit] = useState(PAGE)

	const replays = resource.data ?? []
	const shown = replays.find((entry) => entry.year === Number(params.get('replay'))) ?? replays[0]
	const month = shown?.replay.months.find((entry) => entry.month === Number(params.get('replayMonth')))
	const select = (year: number, chosenMonth?: number) => {
		setLimit(PAGE)
		setParams((current) => {
			current.set('replay', String(year))
			if (chosenMonth) current.set('replayMonth', String(chosenMonth))
			else current.delete('replayMonth')
			return current
		})
	}
	const number = (value: number, digits = 0) => formatCollectionNumber(value, i18n.language, digits)
	const hours = (seconds: number) => {
		if (seconds < 60) return '—'
		return seconds < 3600
			? t('gallery.steamReplay.minutes', { value: number(seconds / 60) })
			: t('gallery.common.hours', { value: number(seconds / 3600, seconds < 36000 ? 1 : 0) })
	}
	const share = (hundredths: number) =>
		new Intl.NumberFormat(collectionLocale(i18n.language), { style: 'percent', maximumFractionDigits: hundredths < 1000 ? 1 : 0 }).format(hundredths / 10000)

	const read = async () => {
		setImporting(true)
		setError(undefined)
		try {
			const read = await importSteamReplays()
			setResults(read)
			if (read.some((entry) => entry.status === 'saved')) resource.refresh()
		} catch {
			setError('importError')
		} finally {
			setImporting(false)
		}
	}
	const open = async (id: number) => {
		setError(undefined)
		try {
			onOpen(await getGameById(id))
		} catch {
			setError('openError')
		}
	}

	const missing = results?.filter((entry) => entry.status === 'notShared' && !replays.some((kept) => kept.year === entry.year)).map((entry) => entry.year) ?? []
	const unread = results?.filter((entry) => entry.status === 'failed' || entry.status === 'blocked').map((entry) => entry.year) ?? []
	const years = (values: number[]) => new Intl.ListFormat(collectionLocale(i18n.language), { type: 'conjunction' }).format([...values].sort((a, b) => a - b).map(String))
	const notices = (
		<div role='status' className='gdb-replay__notices'>
			{missing.length > 0 && (
				<div>
					<p>{t('gallery.steamReplay.notShared', { count: missing.length, years: years(missing) })}</p>
					<p className='gdb-replay__links'>
						{missing.map((year) => (
							<a key={year} href={`https://store.steampowered.com/yearinreview/${steamId}/${year}`} target='_blank' rel='noopener noreferrer'>
								{t('gallery.steamReplay.openYear', { year })}
							</a>
						))}
					</p>
				</div>
			)}
			{unread.length > 0 && <p>{t('gallery.steamReplay.unread', { years: years(unread) })}</p>}
		</div>
	)
	const importButton = (primary: boolean) => (
		<button type='button' className={primary ? 'gdb-button gdb-button--primary' : 'gdb-text-button'} disabled={importing} aria-busy={importing} onClick={() => void read()}>
			{t(importing ? 'gallery.steamReplay.importing' : primary ? 'gallery.steamReplay.import' : 'gallery.steamReplay.update')}
		</button>
	)
	const problem = error && (
		<p className='gdb-error' role='alert'>
			{t(`gallery.steamReplay.${error}`)}
		</p>
	)

	if (!resource.data)
		return resource.error ? (
			<div className='gdb-empty'>
				<h2>{t('gallery.common.loadError')}</h2>
				<button type='button' className='gdb-button' onClick={resource.refresh}>
					{t('gallery.common.retry')}
				</button>
			</div>
		) : (
			<div className='gdb-empty' role='status'>
				{t('gallery.common.loading')}
			</div>
		)
	if (!shown)
		return (
			<div className='gdb-empty gdb-replay__empty'>
				<h2>{t('gallery.steamReplay.emptyTitle')}</h2>
				<p>{t(steamId ? 'gallery.steamReplay.emptyHelp' : 'gallery.steamReplay.linkHelp')}</p>
				{steamId ? (
					importButton(true)
				) : (
					<Link className='gdb-button gdb-button--primary' to='/admin/steam'>
						{t('gallery.steamReplay.link')}
					</Link>
				)}
				{problem}
				{notices}
			</div>
		)

	const { replay } = shown
	const played = replay.games.filter((game) => !game.isDemo).length
	const highest = Math.max(1, ...replay.months.map((entry) => entry.seconds))
	const games = month
		? replay.games
				.filter((game) => month.games[game.appId] != null)
				.map((game) => ({ ...game, seconds: month.games[game.appId] }))
				.sort((a, b) => b.seconds - a.seconds)
		: replay.games
	const total = month?.seconds ?? replay.seconds
	const title = (game: SteamReplayGame) => game.name || t('gallery.steamReplay.unnamed', { id: game.appId })
	const average = (value?: number) => (value ? t('gallery.steamReplay.average', { value: number(value) }) : undefined)
	const figures: [string, string, string | undefined][] = [
		['games', number(played), t('gallery.steamReplay.newGames', { count: replay.newGames })],
		['achievements', number(replay.achievements), t('gallery.steamReplay.rare', { count: replay.rareAchievements })],
		[
			'streak',
			t('gallery.steamReplay.days', { count: replay.longestStreakDays }),
			replay.streakStart ? t('gallery.steamReplay.since', { date: formatCollectionDate(replay.streakStart, i18n.language) }) : undefined,
		],
		['sessions', number(replay.sessions), undefined],
	]
	const playedOn = (['windows', 'linux', 'deck', 'mac', 'vr', 'controller'] as const).filter((key) => replay.shares[key] > 0)

	return (
		<div className='gdb-replay'>
			<div className='gdb-replay__bar'>
				{replays.length > 1 && (
					<CollectionSegmentedControl
						label={t('gallery.statistics.yearLabel')}
						value={String(shown.year)}
						options={replays.map((entry) => ({ value: String(entry.year), label: String(entry.year) }))}
						onChange={(year) => select(Number(year))}
					/>
				)}
				<p>
					<span className='gdb-hint'>{t('gallery.steamReplay.readOn', { date: formatCollectionDate(shown.fetchedAt, i18n.language) })}</span>
					{steamId && importButton(false)}
				</p>
			</div>
			{problem}
			{notices}
			<header className='gdb-replay__total'>
				<p>{t('gallery.steamReplay.heading', { year: shown.year })}</p>
				<strong>{t('gallery.common.hours', { value: number(replay.seconds / 3600) })}</strong>
			</header>
			<dl className='gdb-replay__figures'>
				{figures.map(([key, value, note]) => (
					<div key={key}>
						<dt>{t(`gallery.steamReplay.${key}`)}</dt>
						<dd>{value}</dd>
						{note && <dd className='gdb-hint'>{note}</dd>}
						{replay.average && key !== 'sessions' && (
							<dd className='gdb-hint'>{average({ games: replay.average.games, achievements: replay.average.achievements, streak: replay.average.streakDays }[key])}</dd>
						)}
					</div>
				))}
			</dl>
			<section className='gdb-statistics-panel'>
				<h2>{t('gallery.steamReplay.byMonth')}</h2>
				<div className='gdb-activity-bars' role='group' aria-label={t('gallery.steamReplay.byMonth')}>
					{replay.months.map((entry) => (
						<button
							type='button'
							key={entry.month}
							aria-pressed={month === entry}
							aria-label={`${collectionMonth(entry.month, i18n.language)}: ${hours(entry.seconds)}`}
							onClick={() => select(shown.year, month === entry ? undefined : entry.month)}>
							<span className='gdb-activity-bars__value'>{number(entry.seconds / 3600)}</span>
							<span className='gdb-activity-bars__track'>
								<i style={{ '--bar-height': `${entry.seconds ? Math.max(3, (entry.seconds / highest) * 100) : 0}%` } as CSSProperties} />
							</span>
							<span>{collectionMonth(entry.month, i18n.language, true)}</span>
						</button>
					))}
				</div>
			</section>
			<section className='gdb-replay__games'>
				<div className='gdb-section-heading'>
					<h2>{month ? t('gallery.steamReplay.monthGames', { month: collectionMonth(month.month, i18n.language) }) : t('gallery.steamReplay.yearGames')}</h2>
					{month ? (
						<button type='button' className='gdb-text-button' onClick={() => select(shown.year)}>
							{t('gallery.statistics.allYear')}
						</button>
					) : (
						<span className='gdb-hint'>{t('gallery.common.games', { count: games.length })}</span>
					)}
				</div>
				<ol>
					{games.slice(0, limit).map((game) => {
						const id = shown.gameIds[game.appId]
						const content = (
							<>
								<WishlistArt item={{ appId: game.appId, name: title(game), headerImageUrl: game.headerImageUrl }} />
								<span className='gdb-replay__name'>
									<strong>{title(game)}</strong>
									<small>
										{[
											!month && t('gallery.steamReplay.sessionCount', { count: game.sessions }),
											game.isDemo && t('gallery.steamReplay.demo'),
											game.isNew && t('gallery.steamReplay.new'),
										]
											.filter(Boolean)
											.join(' · ')}
									</small>
								</span>
								<span className='gdb-replay__time'>
									<strong>{hours(game.seconds)}</strong>
									<small>{total ? share((game.seconds / total) * 10000) : ''}</small>
								</span>
								{!id && <CollectionIcon name='external' />}
							</>
						)
						return (
							<li key={game.appId}>
								{id ? (
									<button type='button' onClick={() => void open(id)}>
										{content}
									</button>
								) : (
									<a href={`https://store.steampowered.com/app/${game.appId}/`} target='_blank' rel='noopener noreferrer'>
										{content}
									</a>
								)}
							</li>
						)
					})}
				</ol>
				{games.length > limit && (
					<button type='button' className='gdb-button gdb-stats-more' onClick={() => setLimit((current) => current + PAGE)}>
						{t('gallery.labels.loadMore')}
					</button>
				)}
			</section>
			<div className='gdb-replay__split'>
				<section>
					<h2>{t('gallery.steamReplay.howTitle')}</h2>
					<dl>
						{playedOn.map((key) => (
							<div key={key}>
								<dt>{t(`gallery.steamReplay.on.${key}`)}</dt>
								<dd>{share(replay.shares[key])}</dd>
							</div>
						))}
					</dl>
					<p className='gdb-hint'>{t('gallery.steamReplay.howHelp')}</p>
				</section>
				{replay.releases && (
					<section>
						<h2>{t('gallery.steamReplay.releasesTitle')}</h2>
						<dl>
							{(['new', 'recent', 'classic'] as const).map((key) => (
								<div key={key}>
									<dt>{t(`gallery.steamReplay.releases.${key}`, { year: shown.year, count: replay.releases!.recentYears })}</dt>
									<dd>{share(replay.releases![key] * 100)}</dd>
								</div>
							))}
						</dl>
					</section>
				)}
			</div>
		</div>
	)
}
