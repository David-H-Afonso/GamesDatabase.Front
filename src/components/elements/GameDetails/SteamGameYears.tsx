import { useTranslation } from 'react-i18next'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { getSteamReplays } from '@/services/SteamService/steamReplays'
import { collectionMonth, formatCollectionNumber } from '@/utils/collectionFormatting'

/** What the saved Steam Replays say about one game: its hours of each year and the months it was played. */
export function SteamGameYears({ appId }: { appId: number }) {
	const { t, i18n } = useTranslation()
	const { data } = useCollectionResource('steam-replays', getSteamReplays)
	const years = (data ?? []).flatMap(({ year, replay }) => {
		const game = replay.games.find((entry) => entry.appId === appId)
		if (!game || game.seconds <= 0) return []
		const months = replay.months.filter((month) => (month.games[appId] ?? 0) > 0).map((month) => collectionMonth(month.month, i18n.language, true))
		return [{ year, game, months }]
	})
	if (years.length === 0) return null
	const time = (seconds: number) =>
		seconds < 3600
			? t('gallery.steamReplay.minutes', { value: formatCollectionNumber(Math.max(1, seconds / 60), i18n.language, 0) })
			: t('gallery.common.hours', { value: formatCollectionNumber(seconds / 3600, i18n.language, seconds < 36000 ? 1 : 0) })
	return (
		<section className='gdb-steam-years'>
			<h4>{t('gallery.steamReplay.inYears')}</h4>
			<ul>
				{years.map(({ year, game, months }) => (
					<li key={year}>
						<strong>{year}</strong>
						<span>{[t('gallery.steamReplay.sessionCount', { count: game.sessions }), months.join(', ')].filter(Boolean).join(' · ')}</span>
						<b>{time(game.seconds)}</b>
					</li>
				))}
			</ul>
		</section>
	)
}
