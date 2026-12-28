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
} from '@/services/DataExportService'
import { useGames } from '@/hooks/useGames'
import type { AskConfirm, ShowMessage, FolderAnalysisResult, DatabaseDuplicateGroup } from './types'

export const folderKey = (entityType: FolderReview['entityType'], folderName: string) => `${entityType}:${folderName}`

/** The game or playlist exists and has no folder of its own yet: this may be its only copy. */
export const isOnlyCopy = (review: FolderReview) =>
	review.ownerId != null && !review.folders.some((folder) => folder.savesHere) && review.folders.some((folder) => folder.images.length > 0)

/** The review of repeated games and spare folders, with the changes it offers. */
export const useDataAnalysis = (askConfirm: AskConfirm, showMessage: ShowMessage) => {
	const { t } = useTranslation()
	const { refreshGames, filters } = useGames()
	const [result, setResult] = useState<FolderAnalysisResult | null>(null)
	const [reviewing, setReviewing] = useState(false)
	const [selectedFolders, setSelectedFolders] = useState<string[]>([])
	const [busyFolders, setBusyFolders] = useState<string[]>([])
	const [deletingGameIds, setDeletingGameIds] = useState<number[]>([])
	const [dismissingDuplicateGroups, setDismissingDuplicateGroups] = useState<string[]>([])

	const unusedFolders = (result?.folderReviews ?? []).flatMap((review) =>
		review.folders.filter((folder) => !folder.savesHere && !folder.showsImages).map((folder) => folderKey(review.entityType, folder.folderName))
	)

	// Selecting them all never includes what may be the only copy of something.
	const safeFolders = unusedFolders.filter(
		(key) => !result?.folderReviews?.some((item) => isOnlyCopy(item) && item.folders.some((folder) => folderKey(item.entityType, folder.folderName) === key))
	)

	const review = async () => {
		try {
			setReviewing(true)
			setResult(await analyzeFolders())
			setSelectedFolders([])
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

	const toggleFolder = (key: string) => setSelectedFolders((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]))

	/** Deletes them one by one and says which ones could not be deleted. */
	const deleteFolders = async (keys: string[]) => {
		setBusyFolders(keys)
		const failed: string[] = []
		for (const key of keys) {
			const entityType = key.startsWith('Playlist:') ? 'Playlist' : 'Game'
			const folderName = key.slice(entityType.length + 1)
			try {
				await deleteOrphanFolder(folderName, entityType)
				setResult(
					(current) =>
						current && {
							...current,
							totalFoldersInFilesystem: Math.max(0, current.totalFoldersInFilesystem - (entityType === 'Game' ? 1 : 0)),
							folderReviews: current.folderReviews
								?.map((item) => (item.entityType === entityType ? { ...item, folders: item.folders.filter((folder) => folder.folderName !== folderName) } : item))
								// With only the one in use left there is nothing to decide.
								.filter((item) => item.folders.some((folder) => !folder.savesHere)),
						}
				)
			} catch (error) {
				console.error('Delete folder error:', error)
				failed.push(folderName)
			}
		}
		setBusyFolders([])
		setSelectedFolders((current) => current.filter((key) => !keys.includes(key)))
		if (failed.length > 0) showMessage(t('admin.dataExport.folderDeleteFailed', { folder: failed.join(', ') }), 'error')
		else showMessage(t('admin.dataExport.review.foldersDeleted', { count: keys.length }), 'success')
	}

	const deleteFolder = async (entityType: FolderReview['entityType'], folderName: string) => {
		if (await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.confirmDeleteOrphanFolder', { folder: folderName })))
			await deleteFolders([folderKey(entityType, folderName)])
	}

	const deleteSelectedFolders = async () => {
		if (selectedFolders.length === 0) return
		if (await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.confirmDeleteSelectedOrphanFolders', { count: selectedFolders.length })))
			await deleteFolders(selectedFolders)
	}

	const useFolderImages = async (item: FolderReview, folderName: string) => {
		const key = folderKey(item.entityType, folderName)
		try {
			setBusyFolders([key])
			await takeFolderImages(folderName, item.entityType)
			setResult(await analyzeFolders())
			await refreshGames(filters)
			showMessage(t('admin.dataExport.review.imagesUsed', { name: item.name }), 'success')
		} catch (error) {
			console.error('Use folder images error:', error)
			showMessage(t('admin.dataExport.review.imagesFailed', { name: item.name }), 'error')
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
		unusedFolders,
		safeFolders,
		selectedFolders,
		busyFolders,
		deletingGameIds,
		dismissingDuplicateGroups,
		getDuplicateGroupKey,
		review,
		toggleFolder,
		selectFolders: setSelectedFolders,
		deleteFolder,
		deleteSelectedFolders,
		useFolderImages,
		deleteDuplicateGame,
		dismissDuplicateGroup,
	}
}

export type DataAnalysis = ReturnType<typeof useDataAnalysis>
