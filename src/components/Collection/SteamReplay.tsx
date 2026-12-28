import { useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getSteamReplays, importSteamReplays, type SteamReplayImportResult } from '@/services/SteamService/steamReplays'
import { getGameById } from '@/services/GamesService/GamesService'
import type { Game } from '@/models/api/Game'
import { collectionLocale, collectionMonth, formatCollectionDate, formatCollectionNumber } from '@/utils/collectionFormatting'
import { CollectionSegmentedControl } from './CollectionSegmentedControl'
import { SteamReplayGames } from './SteamReplayGames'
import './SteamReplay.scss'

/** The yearly summaries that Steam gives, kept in GDB. */
export function SteamReplay({ onOpen }: { onOpen: (game: Game) => void }) {
	const { t, i18n } = useTranslation()
	const steamId = useAppSelector((state) => state.auth.user?.steamId)
	const [params, setParams] = useSearchParams()
	const resource = useCollectionResource('steam-replays', getSteamReplays)
	const [importing, setImporting] = useState(false)
	const [missingOpen, setMissingOpen] = useState(false)
	const [results, setResults] = useState<SteamReplayImportResult[]>()
	const [error, setError] = useState<'importError' | 'openError'>()

	const replays = resource.data ?? []
	const shown = replays.find((entry) => entry.year === Number(params.get('replay'))) ?? replays[0]
	const month = shown?.replay.months.find((entry) => entry.month === Number(params.get('replayMonth')))
	const select = (year: number, chosenMonth?: number) => {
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
	const missingYears = missing.length > 0 && (
		<div id='gdb-replay-missing' className='gdb-replay__missing'>
			<p>{t('gallery.steamReplay.notShared', { count: missing.length })}</p>
			<p>
				{missing.map((year) => (
					<a key={year} href={`https://store.steampowered.com/yearinreview/${steamId}/${year}`} target='_blank' rel='noopener noreferrer'>
						{t('gallery.steamReplay.openYear', { year })}
					</a>
				))}
			</p>
		</div>
	)
	const unreadYears = unread.length > 0 && (
		<p role='status' className='gdb-hint'>
			{t('gallery.steamReplay.unread', { years: years(unread) })}
		</p>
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
				{missingYears}
				{unreadYears}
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
	const average = (value?: number) => (value ? t('gallery.steamReplay.average', { value: number(value) }) : undefined)
	const figures: [string, string, ...(string | undefined)[]][] = [
		['hours', t('gallery.common.hours', { value: number(replay.seconds / 3600) }), t('gallery.steamReplay.sessionCount', { count: replay.sessions })],
		['games', number(played), t('gallery.steamReplay.newGames', { count: replay.newGames }), average(replay.average?.games)],
		['achievements', number(replay.achievements), t('gallery.steamReplay.rare', { count: replay.rareAchievements }), average(replay.average?.achievements)],
		[
			'streak',
			t('gallery.steamReplay.days', { count: replay.longestStreakDays }),
			replay.streakStart ? t('gallery.steamReplay.since', { date: formatCollectionDate(replay.streakStart, i18n.language) }) : undefined,
			average(replay.average?.streakDays),
		],
	]
	const playedOn = (['windows', 'linux', 'deck', 'mac', 'vr', 'controller'] as const).filter((key) => replay.shares[key] > 0)

	return (
		<div className='gdb-replay'>
			<div className='gdb-replay__bar'>
				<h2>{t('gallery.steamReplay.heading', { year: shown.year })}</h2>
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
					{missing.length > 0 && (
						<button
							type='button'
							className='gdb-replay__missing-toggle'
							aria-expanded={missingOpen}
							aria-controls='gdb-replay-missing'
							title={t('gallery.steamReplay.missing', { count: missing.length, years: years(missing) })}
							onClick={() => setMissingOpen((open) => !open)}>
							{t('gallery.steamReplay.missingCount', { count: missing.length })}
						</button>
					)}
					{steamId && importButton(false)}
				</p>
			</div>
			{problem}
			{missingOpen && missingYears}
			{unreadYears}
			<div className='gdb-replay__board'>
				<dl className='gdb-replay__figures'>
					{figures.map(([key, value, ...notes]) => (
						<div key={key}>
							<dt>{t(`gallery.steamReplay.${key}`)}</dt>
							<dd>{value}</dd>
							<dd className='gdb-hint'>{notes.filter(Boolean).join(', ')}</dd>
						</div>
					))}
				</dl>
				<section className='gdb-replay__months'>
					<h2>{t('gallery.steamReplay.byMonth')}</h2>
					<div className='gdb-activity-bars' role='group' aria-label={t('gallery.steamReplay.byMonth')}>
						{replay.months.map((entry) => (
							<button
								type='button'
								key={entry.month}
								aria-pressed={month === entry}
								data-best={entry.seconds === highest || undefined}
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
				<div className='gdb-replay__side'>
					<section>
						<h2>{t('gallery.steamReplay.howTitle')}</h2>
						<dl>
							{playedOn.map((key) => (
								<div key={key}>
									<dt>{t(`gallery.steamReplay.on.${key}`)}</dt>
									<dd>{share(replay.shares[key])}</dd>
									<i style={{ '--share': `${replay.shares[key] / 100}%` } as CSSProperties} />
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
										<i style={{ '--share': `${replay.releases![key]}%` } as CSSProperties} />
									</div>
								))}
							</dl>
						</section>
					)}
				</div>
			</div>
			<SteamReplayGames
				key={shown.year}
				games={games}
				gameIds={shown.gameIds}
				title={month ? t('gallery.steamReplay.monthGames', { month: collectionMonth(month.month, i18n.language) }) : t('gallery.steamReplay.yearGames')}
				playlistName={
					month
						? t('gallery.playlist.replayMonthName', { month: collectionMonth(month.month, i18n.language), year: shown.year })
						: t('gallery.playlist.replayName', { year: shown.year })
				}
				onWholeYear={month && (() => select(shown.year))}
				onOpen={(id) => void open(id)}
				hours={hours}
				share={(seconds) => (total ? share((seconds / total) * 10000) : '')}
			/>
		</div>
	)
}
