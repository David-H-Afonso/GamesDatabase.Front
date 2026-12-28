import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	analyzeFolders,
	deleteOrphanFolder,
	deleteDuplicateGame as removeGame,
	dismissDuplicateGames,
	takeFolderImages,
	type DatabaseDuplicateGameDetails,
	type FolderReview,
	type ReviewedFolder,
} from '@/services/DataExportService'
import { useGames } from '@/hooks/useGames'
import type { AskConfirm, ShowMessage, FolderAnalysisResult, DatabaseDuplicateGroup } from './types'

export const folderKey = (entityType: FolderReview['entityType'], folderName: string) => `${entityType}:${folderName}`

/** Name of the notice about the repeated folders, which are deleted together. */
export const REPEATED = 'repeated'

/** The review of repeated games and spare folders, with the changes it offers. */
export const useDataAnalysis = (askConfirm: AskConfirm, showMessage: ShowMessage) => {
	const { t } = useTranslation()
	const { refreshGames, filters } = useGames()
	const [result, setResult] = useState<FolderAnalysisResult | null>(null)
	const [reviewing, setReviewing] = useState(false)
	const [folderNotices, setFolderNotices] = useState<Record<string, { text: string; failed: boolean }>>({})
	const [busyFolders, setBusyFolders] = useState<string[]>([])
	const [deletingGameIds, setDeletingGameIds] = useState<number[]>([])
	const [dismissingDuplicateGroups, setDismissingDuplicateGroups] = useState<string[]>([])

	const folderReviews = result?.folderReviews ?? []
	const notify = (key: string, text: string, failed = false) => setFolderNotices({ [key]: { text, failed } })
	const reasonOf = (error: unknown, fallback: string) => {
		const code = error instanceof Error && 'code' in error ? error.code : undefined
		if (code === 'syncAlreadyRunning') return t('admin.dataExport.review.copyRunning')
		return code === 'folderInUse' ? t('admin.dataExport.review.nowInUse') : fallback
	}

	const review = async () => {
		try {
			setReviewing(true)
			setResult(await analyzeFolders())
			setFolderNotices({})
		} catch (error) {
			console.error('Review error:', error)
			showMessage(t('admin.dataExport.review.failed'), 'error')
		} finally {
			setReviewing(false)
		}
	}

	const getDuplicateGroupKey = (group: DatabaseDuplicateGroup) =>
		group.normalizedKey ||
		group.games
			.map((game) => game.id)
			.sort((a, b) => a - b)
			.join('|')

	const changeGroups = (change: (groups: DatabaseDuplicateGroup[]) => DatabaseDuplicateGroup[]) =>
		setResult((current) =>
			current?.databaseDuplicates
				? { ...current, databaseDuplicates: { ...current.databaseDuplicates, duplicateGroups: change(current.databaseDuplicates.duplicateGroups) } }
				: current
		)

	/** Deletes them one by one, stops at the first that cannot be deleted and says why next to the button. */
	const deleteFolders = async (items: Array<{ entityType: FolderReview['entityType']; folderName: string }>, notice: string) => {
		setBusyFolders(items.map((item) => folderKey(item.entityType, item.folderName)))
		let deleted = 0
		try {
			for (const { entityType, folderName } of items) {
				try {
					await deleteOrphanFolder(folderName, entityType)
				} catch (error) {
					console.error('Delete folder error:', error)
					return notify(notice, reasonOf(error, t('admin.dataExport.folderDeleteFailed', { folder: folderName })), true)
				}
				deleted++
				setResult(
					(current) =>
						current && {
							...current,
							totalFoldersInFilesystem: Math.max(0, current.totalFoldersInFilesystem - (entityType === 'Game' ? 1 : 0)),
							folderReviews: current.folderReviews
								?.map((item) => (item.entityType === entityType ? { ...item, folders: item.folders.filter((folder) => folder.folderName !== folderName) } : item))
								.filter((item) => item.folders.length > 0),
						}
				)
			}
			notify(notice, t('admin.dataExport.review.foldersDeleted', { count: deleted }))
		} finally {
			setBusyFolders([])
		}
	}

	const deleteFolder = async (item: FolderReview, folder: ReviewedFolder) => {
		const message = t(`admin.dataExport.review.${item.ownerId == null ? 'confirmGone' : 'confirmKeepNow'}`, { name: item.name })
		if (await askConfirm(t('admin.dataExport.confirmDeleteTitle'), message))
			await deleteFolders([{ entityType: item.entityType, folderName: folder.folderName }], folderKey(item.entityType, folder.folderName))
	}

	const deleteRepeated = async () => {
		const items = folderReviews.flatMap((item) =>
			item.folders.filter((folder) => folder.repeated).map((folder) => ({ entityType: item.entityType, folderName: folder.folderName }))
		)
		if (await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.review.confirmRepeated', { count: items.length }))) await deleteFolders(items, REPEATED)
	}

	const useFolderImages = async (item: FolderReview, folderName: string) => {
		const key = folderKey(item.entityType, folderName)
		try {
			setBusyFolders([key])
			await takeFolderImages(folderName, item.entityType)
			setResult(await analyzeFolders())
			await refreshGames(filters)
			notify(key, t('admin.dataExport.review.imagesUsed'))
		} catch (error) {
			console.error('Use folder images error:', error)
			notify(key, reasonOf(error, t('admin.dataExport.review.imagesFailed', { name: item.name })), true)
		} finally {
			setBusyFolders([])
		}
	}

	const deleteDuplicateGame = async (game: DatabaseDuplicateGameDetails) => {
		const confirmed = await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.confirmDeleteDuplicateGame', { name: game.name, id: game.id }))
		if (!confirmed) return

		try {
			setDeletingGameIds((current) => [...current, game.id])
			await removeGame(game.id)
			changeGroups((groups) => groups.map((group) => ({ ...group, games: group.games.filter((item) => item.id !== game.id) })).filter((group) => group.games.length > 1))
			await refreshGames(filters)
			showMessage(t('admin.dataExport.gameDeleted', { name: game.name, id: game.id }), 'success')
		} catch (error) {
			console.error('Delete duplicate game error:', error)
			showMessage(t('admin.dataExport.gameDeleteFailed', { name: game.name, id: game.id }), 'error')
		} finally {
			setDeletingGameIds((current) => current.filter((id) => id !== game.id))
		}
	}

	const dismissDuplicateGroup = async (group: DatabaseDuplicateGroup) => {
		const groupKey = getDuplicateGroupKey(group)
		const confirmed = await askConfirm(t('admin.dataExport.confirmDismissTitle'), t('admin.dataExport.confirmDismissDuplicateGroup'), 'primary')
		if (!confirmed) return

		try {
			setDismissingDuplicateGroups((current) => [...current, groupKey])
			const dismissed = await dismissDuplicateGames(group.games.map((game) => game.id))
			changeGroups((groups) => groups.filter((item) => getDuplicateGroupKey(item) !== groupKey))
			showMessage(t('admin.dataExport.duplicateDismissed', { count: dismissed.dismissed }), 'success')
		} catch (error) {
			console.error('Dismiss duplicate group error:', error)
			showMessage(t('admin.dataExport.dismissFailed'), 'error')
		} finally {
			setDismissingDuplicateGroups((current) => current.filter((key) => key !== groupKey))
		}
	}

	return {
		result,
		reviewing,
		folderReviews,
		folderNotices,
		busyFolders,
		deletingGameIds,
		dismissingDuplicateGroups,
		getDuplicateGroupKey,
		review,
		deleteFolder,
		deleteRepeated,
		useFolderImages,
		deleteDuplicateGame,
		dismissDuplicateGroup,
	}
}

export type DataAnalysis = ReturnType<typeof useDataAnalysis>
