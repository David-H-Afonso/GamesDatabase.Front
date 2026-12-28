import { environment } from '@/environments'
import { customFetch } from '@/utils/customFetch'
import { collectionChanged } from '@/services/CollectionService/collectionEvents'
import type { SelectiveExportRequest, SelectiveImportRequest, SelectiveImportResult } from '@/models/api/ImportExport'

export interface DatabaseDuplicateGameDetails {
	id: number
	name: string
	statusName?: string
	platformName?: string
	playedStatusName?: string
	released?: string
	started?: string
	finished?: string
	grade?: number
	critic?: number
	score?: number
	story?: number
	completion?: number
	logo?: string
	hero?: string
	cover?: string
	steamAppId?: number
	steamPlaytimeForever?: number
	createdAt?: string
	updatedAt?: string
	modifiedSinceExport?: boolean
	folderName?: string
	folderPath?: string
	folderExists?: boolean
	filesystemChecked?: boolean
	isExported?: boolean
	lastExportedAt?: string
	logoDownloaded?: boolean
	heroDownloaded?: boolean
	coverDownloaded?: boolean
}

export interface DatabaseDuplicateGroup {
	normalizedKey: string
	games: DatabaseDuplicateGameDetails[]
	reason: string
	matchType?: 'exact' | 'fuzzy' | string
	confidence?: number
}

export interface DatabaseDuplicatesResult {
	totalGamesInDatabase: number
	duplicateGroups: DatabaseDuplicateGroup[]
}

/**
 * Fetches games CSV from the API and returns it as a Blob.
 * @returns Blob containing CSV data
 */
export const exportGamesCSV = async (): Promise<Blob> => {
	const endpoint = environment.apiRoutes.dataExport.gamesCSV

	const csvText = await customFetch<string>(endpoint, {
		method: 'GET',
		headers: { Accept: 'text/csv' },
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})

	return new Blob([csvText], { type: 'text/csv' })
}

/**
 * Uploads a CSV file to the API for import and returns the parsed response.
 * @param csvFile - The CSV file to upload
 * @returns Parsed response from the API
 */
export const importGamesCSV = async (csvFile: File): Promise<any> => {
	const endpoint = environment.apiRoutes.dataExport.gamesCSV
	const formData = new FormData()
	formData.append('csvFile', csvFile)

	return await customFetch<any>(endpoint, {
		method: 'POST',
		body: formData,
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	}).then(collectionChanged)
}

/**
 * Fetches full database export (games + catalogs) from the API and returns it as a Blob.
 * @param onOmitted - Called with the number of stored rows the copy had to leave out, when there are any
 * @returns Blob containing CSV data with all database information
 */
export const exportFullDatabase = async (onOmitted?: (count: number) => void): Promise<Blob> => {
	const endpoint = environment.apiRoutes.dataExport.fullExport

	const csvText = await customFetch<string>(endpoint, {
		method: 'GET',
		headers: { Accept: 'text/csv' },
		baseURL: environment.baseUrl,
		onResponse: (response) => {
			const omitted = Number(response.headers.get('X-Export-Omitted-Count'))
			if (omitted > 0) onOmitted?.(omitted)
		},
		// No timeout - let it take as long as needed
	})

	return new Blob([csvText], { type: 'text/csv' })
}

/** The stored rows a full copy made now would leave out because they point at something that no longer exists. */
export const getExportOmissions = async (): Promise<string[]> =>
	await customFetch(environment.apiRoutes.dataExport.fullExportOmissions, { method: 'GET', baseURL: environment.baseUrl })

export interface ImportSummary {
	copyDate: string | null
	/** Sent back to confirm; only valid for this file and the library as it was summarised. */
	confirmation: string
	added: number
	overwritten: number
	removed: number
	newerThanCopy: number
	editedSince: number
	kept: number
	skipped: number
	omittedInCopy: number
	omittedNow: string[]
	warnings: string[]
	tables: Array<{ table: string; added: number; overwritten: number; removed: number; newerThanCopy: number }>
}

type ImportCount = { imported: number; updated: number }

export interface FullImportResult {
	message: string
	catalogs: {
		platforms: ImportCount
		statuses: ImportCount
		playWiths: ImportCount
		playedStatuses: ImportCount
		replayTypes?: ImportCount
	}
	views?: ImportCount
	games: ImportCount
	replays?: ImportCount
	history?: { imported: number }
	achievements?: ImportCount
	wishlist?: ImportCount
	errors?: string[] | null
}

export interface SafetyCopy {
	id: string
	createdAt: string
	/** What the copy was taken before. */
	kind: 'import' | 'undo'
	source: string | null
	size: number
	added: number
	overwritten: number
	removed: number
	canUndo: boolean
}

const postForm = <T>(endpoint: string, fields: Record<string, string | File>): Promise<T> => {
	const body = new FormData()
	for (const [name, value] of Object.entries(fields)) body.append(name, value)
	// No timeout - a large restore can take long and must not be reported as failed while it runs
	return customFetch<T>(endpoint, { method: 'POST', body, baseURL: environment.baseUrl })
}

/** Says what importing this file would change. Nothing is written. */
export const previewImport = async (csvFile: File): Promise<ImportSummary> => await postForm(environment.apiRoutes.dataExport.fullImportPreview, { csvFile })

/** Merges a previewed copy into the library; the server saves a copy of the current one first. */
export const importFullDatabase = async (csvFile: File, confirmation: string): Promise<{ safetyCopyId: string; summary: ImportSummary; result: FullImportResult }> =>
	await postForm<{ safetyCopyId: string; summary: ImportSummary; result: FullImportResult }>(environment.apiRoutes.dataExport.fullImport, { csvFile, confirmation }).then(
		collectionChanged
	)

export const listSafetyCopies = async (): Promise<SafetyCopy[]> =>
	await customFetch(environment.apiRoutes.dataExport.safetyCopies, { method: 'GET', baseURL: environment.baseUrl, timeout: environment.api?.timeout })

export const downloadSafetyCopy = async (id: string): Promise<Blob> => {
	const csvText = await customFetch<string>(environment.apiRoutes.dataExport.safetyCopy(id), { method: 'GET', headers: { Accept: 'text/csv' }, baseURL: environment.baseUrl })
	return new Blob([csvText], { type: 'text/csv' })
}

export const previewSafetyCopyRestore = async (id: string): Promise<ImportSummary> =>
	await customFetch(environment.apiRoutes.dataExport.previewSafetyCopyRestore(id), { method: 'POST', baseURL: environment.baseUrl })

/** Takes back the import that followed this copy. */
export const restoreSafetyCopy = async (id: string, confirmation: string): Promise<{ safetyCopyId: string; summary: ImportSummary }> =>
	await postForm<{ safetyCopyId: string; summary: ImportSummary }>(environment.apiRoutes.dataExport.restoreSafetyCopy(id), { confirmation }).then(collectionChanged)

/**
 * Exports database to ZIP file (full or partial)
 * @param fullExport - If true, exports everything. If false, exports only updated data
 * @returns Blob containing ZIP file
 */
export const exportToZip = async (fullExport: boolean = true): Promise<Blob> => {
	const endpoint = `${environment.apiRoutes.dataExport.zip}?fullExport=${fullExport}`

	const response = await customFetch<Blob | ArrayBuffer>(endpoint, {
		method: 'GET',
		headers: { Accept: 'application/zip' },
		baseURL: environment.baseUrl,
		// No timeout - let it take as long as needed
	})

	if (response instanceof Blob) return response
	return new Blob([response], { type: 'application/zip' })
}

export interface NetworkBackupReport {
	stats: {
		elapsedSeconds: number
		totalGames: number
		gamesSynced: number
		gamesSkipped: number
		imagesSynced: number
		imagesFailed: number
		imagesRetried: number
		filesWritten: number
		totalPlaylists: number
		playlistsSynced: number
		playlistImagesSynced: number
	}
	failedImages: Array<{ gameName: string; imageTypes: string[]; kind?: 'game' | 'playlist'; id?: number | null; reason?: 'missing' | 'download' }>
	omittedRows?: string[] | null
}

export interface NetworkBackupJob {
	id: string
	fullExport: boolean
	state: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted'
	cancelRequested: boolean
	createdAt: string
	finishedAt: string | null
	totalGames: number
	processedGames: number
	error: string | null
	result: NetworkBackupReport | null
}

/** Starts the backup on the server, or returns the one already running for this account. */
export const startNetworkBackup = async (fullExport: boolean): Promise<{ job: NetworkBackupJob }> =>
	await customFetch(environment.apiRoutes.dataExport.networkJobs, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: { fullExport },
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})

export const getCurrentNetworkBackup = async (): Promise<{ job: NetworkBackupJob | null }> =>
	await customFetch(environment.apiRoutes.dataExport.currentNetworkJob, { method: 'GET', baseURL: environment.baseUrl, timeout: environment.api?.timeout })

export const cancelNetworkBackup = async (id: string): Promise<{ job: NetworkBackupJob }> =>
	await customFetch(environment.apiRoutes.dataExport.cancelNetworkJob(id), { method: 'POST', baseURL: environment.baseUrl, timeout: environment.api?.timeout })

export interface ReviewedImage {
	type: 'cover' | 'hero' | 'logo'
	url: string
	/** Identical to the current one of the same type. */
	same: boolean
}

export interface ReviewedFolder {
	folderName: string
	/** Everything inside is also in the folder in use: deleting this one loses nothing. */
	repeated: boolean
	/** Its images can replace the current ones, which are saved and would not be lost. */
	canUse: boolean
	images: ReviewedImage[]
	sizeBytes: number
	fileCount: number
	modifiedAt?: string | null
	savedName?: string | null
}

/** The left over folders of one game or playlist, next to what it shows now. */
export interface FolderReview {
	entityType: 'Game' | 'Playlist'
	name: string
	/** Absent when it belongs to nothing in the library. */
	ownerId?: number | null
	current: ReviewedImage[]
	folders: ReviewedFolder[]
}

/** Repeated games and the image folders that need a decision. */
export const analyzeFolders = async (): Promise<{
	totalGamesInDatabase: number
	totalFoldersInFilesystem: number
	missingGameFolders: Array<{ gameId: number; gameName: string }>
	databaseDuplicates?: DatabaseDuplicatesResult
	folderReviews?: FolderReview[]
	/** False when the server has no image storage. */
	storageAvailable?: boolean
}> =>
	await customFetch(environment.apiRoutes.dataExport.analyzeFolders, {
		method: 'GET',
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})

/** The game or playlist takes the images of that folder, which keeps the ones it had. */
export const takeFolderImages = async (folderName: string, entityType: 'Game' | 'Playlist'): Promise<{ folderName: string }> =>
	await customFetch(environment.apiRoutes.dataExport.useFolderImages, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: { folderName, entityType },
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	}).then(collectionChanged)

export const deleteOrphanFolder = async (folderName: string, entityType: 'Game' | 'Playlist' = 'Game'): Promise<{ folderName: string }> => {
	const endpoint = environment.apiRoutes.dataExport.deleteOrphanFolder

	return await customFetch(endpoint, {
		method: 'DELETE',
		headers: { 'Content-Type': 'application/json' },
		body: { folderName, entityType },
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})
}

export const deleteDuplicateGame = async (gameId: number): Promise<{ gameId: number; deleted: boolean; message: string }> => {
	const endpoint = environment.apiRoutes.dataExport.deleteDuplicateGame(gameId)

	return await customFetch(endpoint, {
		method: 'DELETE',
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	}).then(collectionChanged)
}

export const dismissDuplicateGames = async (gameIds: number[]): Promise<{ dismissed: number; message: string }> => {
	const endpoint = environment.apiRoutes.dataExport.dismissDuplicateGames

	return await customFetch(endpoint, {
		method: 'POST',
		body: { gameIds },
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})
}

/**
 * Updates image URLs in the database to match the filesystem structure.
 * @param imageBaseUrl Optional base URL override (e.g. "http://192.168.0.32:8082").
 *                     Falls back to the server-configured ImageSettings:BaseUrl when omitted.
 */
export const updateImageUrls = async (
	imageBaseUrl?: string
): Promise<{
	totalGames: number
	updatedGames: number
	skippedGames: number
	alreadyCorrect: number
	noImagesFound: number
	nasAccessible: boolean
	nasWarning?: string
}> => {
	const endpoint = environment.apiRoutes.dataExport.updateImageUrls

	return await customFetch(endpoint, {
		method: 'POST',
		params: imageBaseUrl ? { imageBaseUrl } : undefined,
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	}).then(collectionChanged)
}

/**
 * Clears the image proxy cache (_proxy_cache directory) on the server.
 * @returns Result with count of deleted files
 */
export const clearImageCache = async (): Promise<{ deletedFiles: number; message: string }> => {
	const endpoint = environment.apiRoutes.dataExport.clearImageCache

	return await customFetch(endpoint, {
		method: 'POST',
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})
}

/**
 * Triggers a download of a Blob using an anchor element. Throws if the Blob is empty.
 * @param blob - The Blob to download
 * @param filename - The desired filename for the downloaded file
 * @returns void
 */
export const downloadBlob = (blob: Blob, filename: string): void => {
	if (blob.size === 0) throw new Error('File is empty')

	const objectUrl = window.URL.createObjectURL(blob)
	const a = document.createElement('a')
	a.href = objectUrl
	a.download = filename
	document.body.appendChild(a)
	a.click()
	document.body.removeChild(a)
	window.URL.revokeObjectURL(objectUrl)
}

export type ExportType = 'full' | 'partial'

export interface ExportFileNameOptions {
	prefix?: string
	suffix?: string
	exportType?: ExportType
	extension?: string
}

/**
 * Builds a customizable export filename.
 * Format: {prefix}-{YYYYMMDD}-{exportType}[-{suffix}].{ext}
 */
export const buildExportFileName = (options: ExportFileNameOptions = {}): string => {
	const { prefix = '', suffix = '', exportType = 'full', extension = 'csv' } = options
	const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
	const parts = [prefix.trim(), date, exportType]
	if (suffix.trim()) parts.push(suffix.trim())
	return `${parts.filter(Boolean).join('-')}.${extension}`
}
/**
 * Exports a selective set of games to CSV using per-property cleaning rules.
 * @param request - IDs of games to export + global/per-game property configs
 * @returns Blob containing the CSV
 */
export const selectiveExportGames = async (request: SelectiveExportRequest): Promise<Blob> => {
	const endpoint = environment.apiRoutes.dataExport.selectiveExport

	const csvText = await customFetch<string>(endpoint, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', 'Accept': 'text/csv' },
		body: request,
		baseURL: environment.baseUrl,
		timeout: environment.api?.timeout,
	})

	return new Blob([csvText], { type: 'text/csv' })
}

/**
 * Imports games from a CSV file with per-property transformation rules.
 * @param source - CSV file or raw CSV text string
 * @param config - Global and per-game import configuration
 * @returns Import result statistics
 */
export const selectiveImportGames = async (source: File | string, config: SelectiveImportRequest): Promise<SelectiveImportResult> => {
	const endpoint = environment.apiRoutes.dataExport.selectiveImport
	const formData = new FormData()

	if (source instanceof File) {
		formData.append('csvFile', source)
	} else {
		formData.append('csvText', source)
	}
	formData.append('configJson', JSON.stringify(config))

	return await customFetch<SelectiveImportResult>(endpoint, {
		method: 'POST',
		body: formData,
		baseURL: environment.baseUrl,
	}).then(collectionChanged)
}

/**
 * Parses a CSV string (or reads a File) and returns all game names found in it.
 * Only rows with Type === "Game" and a non-empty Name are returned.
 */
export const parseCSVGameNames = async (source: File | string): Promise<string[]> => {
	const text = source instanceof File ? await source.text() : source

	const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '')
	if (lines.length < 2) return []

	// Parse header to find Type and Name column indices
	const header = splitCSVLine(lines[0])
	const typeIdx = header.findIndex((h) => h.trim().toLowerCase() === 'type')
	const nameIdx = header.findIndex((h) => h.trim().toLowerCase() === 'name')

	if (typeIdx === -1 || nameIdx === -1) return []

	const gameNames: string[] = []
	for (let i = 1; i < lines.length; i++) {
		const cols = splitCSVLine(lines[i])
		if (cols[typeIdx]?.trim() === 'Game' && cols[nameIdx]?.trim()) {
			gameNames.push(cols[nameIdx].trim())
		}
	}
	return gameNames
}

/** Minimal CSV line splitter (handles quoted fields). */
function splitCSVLine(line: string): string[] {
	const result: string[] = []
	let current = ''
	let inQuotes = false
	for (let i = 0; i < line.length; i++) {
		const ch = line[i]
		if (ch === '"') {
			if (inQuotes && line[i + 1] === '"') {
				current += '"'
				i++
			} else inQuotes = !inQuotes
		} else if (ch === ',' && !inQuotes) {
			result.push(current)
			current = ''
		} else {
			current += ch
		}
	}
	result.push(current)
	return result
}
