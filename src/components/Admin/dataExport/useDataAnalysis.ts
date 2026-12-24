import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
	analyzeFolders,
	analyzeDatabaseDuplicates,
	deleteOrphanFolder,
	deleteDuplicateGame,
	dismissDuplicateGames,
	type DatabaseDuplicateGameDetails,
} from '@/services/DataExportService'
import { useGames } from '@/hooks/useGames'
import type { AskConfirm, ShowMessage, FolderAnalysisResult, DatabaseDuplicatesResult, DatabaseDuplicateGroup } from './types'

/** Folder and duplicate analysis with the deletions they offer. */
export const useDataAnalysis = (askConfirm: AskConfirm, showMessage: ShowMessage) => {
	const { t } = useTranslation()
	const { refreshGames, filters } = useGames()
	const [analysisResult, setAnalysisResult] = useState<FolderAnalysisResult | null>(null)
	const [analyzingFolders, setAnalyzingFolders] = useState(false)
	const [dbDuplicatesResult, setDbDuplicatesResult] = useState<DatabaseDuplicatesResult | null>(null)
	const [analyzingDbDuplicates, setAnalyzingDbDuplicates] = useState(false)
	const [selectedOrphanFolders, setSelectedOrphanFolders] = useState<string[]>([])
	const [deletingFolders, setDeletingFolders] = useState<string[]>([])
	const [expandedDuplicateGroups, setExpandedDuplicateGroups] = useState<string[]>([])
	const [deletingGameIds, setDeletingGameIds] = useState<number[]>([])
	const [dismissingDuplicateGroups, setDismissingDuplicateGroups] = useState<string[]>([])

	const handleAnalyzeFolders = async () => {
		try {
			setAnalyzingFolders(true)
			const result = await analyzeFolders()
			setAnalysisResult(result)
			setSelectedOrphanFolders([])
			const dbDups = result.databaseDuplicates?.duplicateGroups.length ?? 0
			const msg = dbDups > 0 ? t('admin.dataExport.analysisDuplicates', { count: dbDups }) : t('admin.dataExport.analysisComplete')
			showMessage(msg, 'success')
		} catch (error) {
			console.error('Folder analysis error:', error)
			showMessage(t('admin.dataExport.msgFolderAnalysisError'), 'error')
		} finally {
			setAnalyzingFolders(false)
		}
	}

	const handleAnalyzeDatabaseDuplicates = async () => {
		try {
			setAnalyzingDbDuplicates(true)
			const result = await analyzeDatabaseDuplicates()
			setDbDuplicatesResult(result)
			setExpandedDuplicateGroups(result.duplicateGroups.map((group) => group.normalizedKey))
			if (result.duplicateGroups.length === 0) {
				showMessage(t('admin.dataExport.dupNoDuplicates'), 'success')
			} else {
				showMessage(t('admin.dataExport.dupFoundToast', { count: result.duplicateGroups.length }), 'success')
			}
		} catch (error) {
			console.error('DB duplicate analysis error:', error)
			showMessage(t('admin.dataExport.errorAnalyze'), 'error')
		} finally {
			setAnalyzingDbDuplicates(false)
		}
	}

	const getDuplicateGroupKey = (group: DatabaseDuplicateGroup) =>
		group.normalizedKey ||
		group.games
			.map((game) => game.id)
			.sort((a, b) => a - b)
			.join('|')

	const updateDuplicateResultsAfterDelete = (gameId: number) => {
		const removeGame = (groups: DatabaseDuplicateGroup[]) =>
			groups.map((group) => ({ ...group, games: group.games.filter((game) => game.id !== gameId) })).filter((group) => group.games.length > 1)

		setDbDuplicatesResult((current) => (current ? { ...current, duplicateGroups: removeGame(current.duplicateGroups) } : current))
		setAnalysisResult((current) =>
			current?.databaseDuplicates
				? {
						...current,
						databaseDuplicates: {
							...current.databaseDuplicates,
							duplicateGroups: removeGame(current.databaseDuplicates.duplicateGroups),
						},
					}
				: current
		)
	}

	const removeDuplicateGroupFromResults = (groupKey: string) => {
		const removeGroup = (groups: DatabaseDuplicateGroup[]) => groups.filter((group) => getDuplicateGroupKey(group) !== groupKey)

		setDbDuplicatesResult((current) => (current ? { ...current, duplicateGroups: removeGroup(current.duplicateGroups) } : current))
		setAnalysisResult((current) =>
			current?.databaseDuplicates
				? {
						...current,
						databaseDuplicates: {
							...current.databaseDuplicates,
							duplicateGroups: removeGroup(current.databaseDuplicates.duplicateGroups),
						},
					}
				: current
		)
		setExpandedDuplicateGroups((current) => current.filter((key) => key !== groupKey))
	}

	const toggleOrphanSelection = (folderName: string) => {
		setSelectedOrphanFolders((current) => (current.includes(folderName) ? current.filter((name) => name !== folderName) : [...current, folderName]))
	}

	const handleDeleteOrphanFolder = async (folderName: string, entityType: 'Game' | 'Playlist' = 'Game') => {
		const confirmed = await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.confirmDeleteOrphanFolder', { folder: folderName }))
		if (!confirmed) return

		try {
			setDeletingFolders((current) => [...current, folderName])
			const result = await deleteOrphanFolder(folderName, entityType)
			setAnalysisResult((current) =>
				current
					? {
							...current,
							totalFoldersInFilesystem: Math.max(0, current.totalFoldersInFilesystem - 1),
							difference: current.difference - 1,
							orphanFolders: entityType === 'Game' ? current.orphanFolders.filter((folder) => folder.folderName !== folderName) : current.orphanFolders,
							playlistOrphanFolders:
								entityType === 'Playlist' ? current.playlistOrphanFolders?.filter((folder) => folder.folderName !== folderName) : current.playlistOrphanFolders,
						}
					: current
			)
			setSelectedOrphanFolders((current) => current.filter((name) => name !== folderName))
			showMessage(t('admin.dataExport.folderDeleted', { folder: result.folderName }), 'success')
		} catch (error) {
			console.error('Delete orphan folder error:', error)
			showMessage(t('admin.dataExport.folderDeleteFailed', { folder: folderName }), 'error')
		} finally {
			setDeletingFolders((current) => current.filter((name) => name !== folderName))
		}
	}

	const handleDeleteSelectedOrphanFolders = async () => {
		if (selectedOrphanFolders.length === 0) return
		const confirmed = await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.confirmDeleteSelectedOrphanFolders', { count: selectedOrphanFolders.length }))
		if (!confirmed) return

		let failed = false
		for (const folderName of selectedOrphanFolders) {
			try {
				setDeletingFolders((current) => [...current, folderName])
				await deleteOrphanFolder(folderName)
				setAnalysisResult((current) =>
					current
						? {
								...current,
								totalFoldersInFilesystem: Math.max(0, current.totalFoldersInFilesystem - 1),
								difference: current.difference - 1,
								orphanFolders: current.orphanFolders.filter((folder) => folder.folderName !== folderName),
							}
						: current
				)
			} catch (error) {
				console.error('Delete orphan folder error:', error)
				showMessage(t('admin.dataExport.folderDeleteFailed', { folder: folderName }), 'error')
				failed = true
				break
			} finally {
				setDeletingFolders((current) => current.filter((name) => name !== folderName))
			}
		}

		setSelectedOrphanFolders([])
		// A failure must stay on screen, not be replaced by the success line.
		if (!failed) showMessage(t('admin.dataExport.foldersProcessed'), 'success')
	}

	const toggleDuplicateGroup = (key: string) => {
		setExpandedDuplicateGroups((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]))
	}

	const handleDeleteDuplicateGame = async (game: DatabaseDuplicateGameDetails) => {
		const confirmed = await askConfirm(t('admin.dataExport.confirmDeleteTitle'), t('admin.dataExport.confirmDeleteDuplicateGame', { name: game.name, id: game.id }))
		if (!confirmed) return

		try {
			setDeletingGameIds((current) => [...current, game.id])
			await deleteDuplicateGame(game.id)
			updateDuplicateResultsAfterDelete(game.id)
			await refreshGames(filters)
			showMessage(t('admin.dataExport.gameDeleted', { name: game.name, id: game.id }), 'success')
		} catch (error) {
			console.error('Delete duplicate game error:', error)
			showMessage(t('admin.dataExport.gameDeleteFailed', { name: game.name, id: game.id }), 'error')
		} finally {
			setDeletingGameIds((current) => current.filter((id) => id !== game.id))
		}
	}

	const handleDismissDuplicateGroup = async (group: DatabaseDuplicateGroup) => {
		const groupKey = getDuplicateGroupKey(group)
		const confirmed = await askConfirm(t('admin.dataExport.confirmDismissTitle'), t('admin.dataExport.confirmDismissDuplicateGroup'), 'primary')
		if (!confirmed) return

		try {
			setDismissingDuplicateGroups((current) => [...current, groupKey])
			const result = await dismissDuplicateGames(group.games.map((game) => game.id))
			removeDuplicateGroupFromResults(groupKey)
			showMessage(t('admin.dataExport.duplicateDismissed', { count: result.dismissed }), 'success')
		} catch (error) {
			console.error('Dismiss duplicate group error:', error)
			showMessage(t('admin.dataExport.dismissFailed'), 'error')
		} finally {
			setDismissingDuplicateGroups((current) => current.filter((key) => key !== groupKey))
		}
	}

	return {
		analysisResult,
		analyzingFolders,
		dbDuplicatesResult,
		analyzingDbDuplicates,
		selectedOrphanFolders,
		deletingFolders,
		expandedDuplicateGroups,
		deletingGameIds,
		dismissingDuplicateGroups,
		getDuplicateGroupKey,
		handleAnalyzeFolders,
		handleAnalyzeDatabaseDuplicates,
		toggleOrphanSelection,
		handleDeleteOrphanFolder,
		handleDeleteSelectedOrphanFolders,
		toggleDuplicateGroup,
		handleDeleteDuplicateGame,
		handleDismissDuplicateGroup,
	}
}

export type DataAnalysis = ReturnType<typeof useDataAnalysis>
