import type { Game, ManualCompletion } from '@/models/api/Game'

const hasAllCachedAchievements = (game: Game) =>
	Boolean(game.steamAchievementsTotal && game.steamAchievementsTotal > 0 && game.steamAchievementsUnlocked === game.steamAchievementsTotal)
export const gameManualCompletion = (game: Game): ManualCompletion => game.manualCompletion ?? (game.isManuallyCompleted ? (game.steamAppId ? 'completed' : 'full') : 'none')

/** Prefer the server policy; retain compatibility with older API responses. */
export const isGameFullyCompleted = (game: Game): boolean => game.isFullyCompleted ?? (hasAllCachedAchievements(game) || gameManualCompletion(game) === 'full')

export const isGameCompleted = (game: Game): boolean =>
	game.isCompleted ?? (gameManualCompletion(game) !== 'none' || Boolean(game.steamCompletionPreserved) || (game.steamSetsCompleted ?? 0) > 0 || hasAllCachedAchievements(game))

const hasManualFullBadge = (game: Game) => game.manualCompletion === 'full' && !(game.steamAppId && hasAllCachedAchievements(game))
export const completionLabelKey = (game: Game) => (isGameFullyCompleted(game) ? (hasManualFullBadge(game) ? 'game.card.fullManual' : 'game.card.full') : 'game.card.completed')

export const completionTitleKey = (game: Game) =>
	isGameFullyCompleted(game) ? (hasManualFullBadge(game) ? 'game.card.fullManualTitle' : 'game.card.fullCompletionTitle') : 'game.card.completedTitle'
