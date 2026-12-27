import { useMemo } from 'react'
import { useAppSelector } from '@/store/hooks'
import type { RuleCatalogs } from '@/utils/playlistRules'

/** The options that the conditions of a playlist refer to, with the retired ones when they are loaded. */
export const useRuleCatalogs = (): Required<RuleCatalogs> => {
	const status = useAppSelector((state) => state.gameStatus)
	const platform = useAppSelector((state) => state.gamePlatform)
	const played = useAppSelector((state) => state.gamePlayedStatus)
	const playWith = useAppSelector((state) => state.gamePlayWith)
	return useMemo(
		() => ({
			statuses: [...new Map([...status.statuses, ...status.activeStatuses].map((value) => [value.id, value])).values()],
			platforms: platform.platforms.length ? platform.platforms : platform.activePlatforms,
			playedStatuses: played.playedStatuses.length ? played.playedStatuses : played.activePlayedStatuses,
			playWith: playWith.playWithOptions.length ? playWith.playWithOptions : playWith.activePlayWithOptions,
		}),
		[status.statuses, status.activeStatuses, platform, played, playWith]
	)
}
