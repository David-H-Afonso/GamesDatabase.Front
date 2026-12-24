import type { ReactNode } from 'react'
import type { DatabaseDuplicateGameDetails } from '@/services/DataExportService'

export type AskConfirm = (title: string, message: ReactNode, variant?: 'danger' | 'primary') => Promise<boolean>
export type ShowMessage = (text: string, type: 'success' | 'error') => void

export interface FolderAnalysisResult {
	totalGamesInDatabase: number
	totalFoldersInFilesystem: number
	difference: number
	potentialDuplicates: PotentialDuplicate[]
	orphanFolders: OrphanFolder[]
	missingGameFolders: MissingGameFolder[]
	totalPlaylistsInDatabase?: number
	totalPlaylistFoldersInFilesystem?: number
	playlistFolderDifference?: number
	playlistPotentialDuplicates?: PotentialDuplicate[]
	playlistOrphanFolders?: OrphanFolder[]
	databaseDuplicates?: DatabaseDuplicatesResult
}

export interface PotentialDuplicate {
	gameName: string
	folderNames: string[]
	reason: string
}

export interface OrphanFolder {
	folderName: string
	fullPath: string
	reason?: string
	createdAt?: string
	modifiedAt?: string
	sizeBytes?: number
	fileCount?: number
}

export interface MissingGameFolder {
	gameId: number
	gameName: string
	expectedFolderName: string
	expectedFullPath: string
}

export interface DatabaseDuplicatesResult {
	totalGamesInDatabase: number
	duplicateGroups: DatabaseDuplicateGroup[]
}

export interface DatabaseDuplicateGroup {
	normalizedKey: string
	games: DatabaseDuplicateGameDetails[]
	reason: string
	matchType?: string
	confidence?: number
}
