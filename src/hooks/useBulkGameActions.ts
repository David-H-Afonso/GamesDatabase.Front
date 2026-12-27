import { useTranslation } from 'react-i18next'
import { useGameMetadata } from '@/components/Collection/gameMetadataContext'
import type { BulkEditData } from '@/components/Home/components/BulkEditModal'
import type { Game } from '@/models/api/Game'
import type { MetadataArtworkField } from '@/services/GamesService/MetadataAutofillService'
import { useGames } from './useGames'

export interface BulkNotice {
	message: string
	type: 'success' | 'error'
}

/** What can be done to several chosen games at once, the same in the Library and in a playlist. */
export const useBulkGameActions = (games: Game[], notify: (notice: BulkNotice) => void) => {
	const { t } = useTranslation()
	const { bulkUpdateGamesById } = useGames()
	const metadata = useGameMetadata()
	const busy = Boolean(metadata?.batch?.busy)
	const targets = (chosen: Game[]) => chosen.map(({ id, name }) => ({ id, name }))
	const started = (value?: boolean) => {
		if (!value) notify({ message: t('metadata.batch.startFailed'), type: 'error' })
	}
	return {
		busy,
		refreshingImages: Boolean(busy && metadata?.batch?.artworkField),
		autofill: (options: { overwrite: boolean }) => {
			if (!busy) started(metadata?.openBatch(targets(games), options))
		},
		refreshImages: (field: MetadataArtworkField) => {
			if (busy) return
			const linked = games.filter((game) => game.steamAppId)
			if (linked.length) started(metadata?.openArtworkBatch(targets(linked), field))
			else notify({ message: t('home.bulkImageRefreshNoSteam'), type: 'error' })
		},
		edit: async (updates: BulkEditData) => {
			const result = (await bulkUpdateGamesById({ gameIds: games.map((game) => game.id), ...updates })) as { updatedCount: number; totalRequested: number }
			notify({ message: t('home.bulkUpdateSuccess', { updated: result.updatedCount, total: result.totalRequested }), type: 'success' })
		},
	}
}
