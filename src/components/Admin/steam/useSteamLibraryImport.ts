import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { fetchSteamLibrary, importSteamGames, markSteamGameLinked } from '@/store/features/steam/steamSlice'
import { steamService } from '@/services/SteamService/SteamService'
import { invalidateCollection } from '@/services/CollectionService/collectionEvents'
import { invalidateCache, triggerGamesRefresh } from '@/store/features/games/gamesSlice'
import type { Notify } from './notify'

export type ImportAction = 'create' | 'skip' | 'link'
export type LibrarySortKey = 'appId' | 'name' | 'playtime' | 'status' | 'action'
type SortDirection = 'asc' | 'desc'
export interface LinkTarget {
	gameId: number
	gameName: string
}

// Client-side pagination keeps the mounted DOM bounded even for very large libraries.
export const LIBRARY_PAGE_SIZE = 50

/** What to do with each game of the Steam library: create it, link it or leave it. */
export const useSteamLibraryImport = (notify: Notify, showNoGames: () => void) => {
	const dispatch = useAppDispatch()
	const { t } = useTranslation()
	const { library, libraryLoading, importLoading } = useAppSelector((state) => state.steam)
	const [rowActions, setRowActions] = useState<Map<number, ImportAction>>(new Map())
	const [linkTargets, setLinkTargets] = useState<Map<number, LinkTarget>>(new Map())
	const [filterUnmatched, setFilterUnmatched] = useState(false)
	const [linkLoading, setLinkLoading] = useState(false)
	const [linkResults, setLinkResults] = useState<{ linked: number; errors: string[] } | null>(null)
	const [librarySearch, setLibrarySearch] = useState('')
	const [librarySort, setLibrarySort] = useState<{ key: LibrarySortKey; direction: SortDirection }>({ key: 'appId', direction: 'asc' })
	const quickImportRef = useRef(false)
	const [quickImportId, setQuickImportId] = useState<number | null>(null)

	const getAction = (appId: number): ImportAction => rowActions.get(appId) ?? 'skip'

	const setAction = (appId: number, action: ImportAction) => {
		setRowActions((prev) => new Map(prev).set(appId, action))
		if (action !== 'link') {
			setLinkTargets((prev) => {
				const m = new Map(prev)
				m.delete(appId)
				return m
			})
		}
	}

	const setLinkTarget = (appId: number, target: LinkTarget | null) => {
		setLinkTargets((prev) => {
			const m = new Map(prev)
			if (target) m.set(appId, target)
			else m.delete(appId)
			return m
		})
	}

	const handleImport = async () => {
		if (quickImportRef.current) return
		const appIds = library.filter((g) => getAction(g.appId) === 'create').map((g) => g.appId)

		const toLink = library.filter((g) => getAction(g.appId) === 'link' && linkTargets.has(g.appId))

		if (appIds.length === 0 && toLink.length === 0) {
			showNoGames()
			return
		}

		if (toLink.length > 0) {
			setLinkLoading(true)
			const errors: string[] = []
			let linked = 0
			for (const game of toLink) {
				const target = linkTargets.get(game.appId)!
				try {
					await steamService.linkGame(game.appId, target.gameId)
					linked++
				} catch {
					errors.push(t('admin.steam.libraryView.linkError', { game: game.name, target: target.gameName }))
				}
			}
			setLinkLoading(false)
			setLinkResults({ linked, errors })
		}

		// Create actions
		if (appIds.length > 0) {
			await dispatch(importSteamGames({ appIds, createMissing: true }))
		}

		// Refresh library so "En GDB" badges update
		setRowActions(new Map())
		setLinkTargets(new Map())
		await dispatch(fetchSteamLibrary())
	}

	const handleSelectAllUnmatched = () => {
		const newMap = new Map(rowActions)
		library.forEach((g) => {
			if (!g.gdbGameId) newMap.set(g.appId, 'create')
		})
		setRowActions(newMap)
	}

	const handleQuickImport = async (appId: number) => {
		if (quickImportRef.current || importLoading || linkLoading || libraryLoading || library.find((game) => game.appId === appId)?.gdbGameId) return
		quickImportRef.current = true
		setQuickImportId(appId)
		notify(null)
		try {
			const result = await dispatch(importSteamGames({ appIds: [appId], createMissing: true })).unwrap()
			const imported = result.importedGames?.find((game) => game.appId === appId)
			if (!result.success || !imported?.gdbGameId || imported.action === 'error') throw new Error('Unconfirmed Steam import')
			dispatch(markSteamGameLinked({ appId, gameId: imported.gdbGameId, gameName: imported.name }))
			setRowActions((current) => {
				const next = new Map(current)
				next.delete(appId)
				return next
			})
			setLinkTargets((current) => {
				const next = new Map(current)
				next.delete(appId)
				return next
			})
			dispatch(invalidateCache())
			dispatch(triggerGamesRefresh())
			invalidateCollection()
			await dispatch(fetchSteamLibrary()).unwrap()
		} catch {
			notify(t('admin.steam.libraryView.quickCreateError'), false)
		} finally {
			quickImportRef.current = false
			setQuickImportId(null)
		}
	}

	const getStatusSortValue = (game: (typeof library)[number]) => (game.gdbGameId ? 1 : 0)

	const getActionSortValue = (appId: number) => {
		const action = getAction(appId)
		switch (action) {
			case 'create':
				return 2
			case 'link':
				return 1
			case 'skip':
			default:
				return 0
		}
	}

	const handleLibrarySort = (key: LibrarySortKey) => {
		setLibrarySort((current) => {
			if (current.key === key) {
				return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
			}

			return { key, direction: key === 'playtime' ? 'desc' : 'asc' }
		})
	}

	const filteredLibrary = useMemo(() => {
		const normalizedSearch = librarySearch.trim().toLowerCase()
		const filtered = library.filter((g) => !filterUnmatched || !g.gdbGameId).filter((g) => !normalizedSearch || g.name.toLowerCase().includes(normalizedSearch))

		const sorted = [...filtered].sort((left, right) => {
			let comparison: number

			switch (librarySort.key) {
				case 'name':
					comparison = left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
					break
				case 'playtime':
					comparison = (left.playtimeForever ?? 0) - (right.playtimeForever ?? 0)
					break
				case 'status':
					comparison = getStatusSortValue(left) - getStatusSortValue(right)
					break
				case 'action':
					comparison = getActionSortValue(left.appId) - getActionSortValue(right.appId)
					break
				case 'appId':
				default:
					comparison = left.appId - right.appId
					break
			}

			if (comparison === 0 && librarySort.key !== 'appId') {
				comparison = left.appId - right.appId
			}

			return librarySort.direction === 'asc' ? comparison : -comparison
		})

		return sorted
	}, [filterUnmatched, getAction, library, librarySearch, librarySort])

	const [libraryPage, setLibraryPage] = useState(1)
	const libraryPageCount = Math.max(1, Math.ceil(filteredLibrary.length / LIBRARY_PAGE_SIZE))

	// Reset to the first page whenever the effective result set changes.
	useEffect(() => {
		setLibraryPage(1)
	}, [librarySearch, filterUnmatched, librarySort])

	const clampedLibraryPage = Math.min(libraryPage, libraryPageCount)
	const pagedLibrary = filteredLibrary.slice((clampedLibraryPage - 1) * LIBRARY_PAGE_SIZE, clampedLibraryPage * LIBRARY_PAGE_SIZE)
	const handleSelectVisible = () => {
		// Exact current page/filter only: do not leave hidden create/link actions armed.
		setRowActions(new Map(pagedLibrary.filter((game) => !game.gdbGameId).map((game) => [game.appId, 'create' as const])))
		setLinkTargets(new Map())
	}
	const libraryBusy = libraryLoading || importLoading || linkLoading || quickImportId !== null

	const toCreateCount = library.filter((g) => getAction(g.appId) === 'create').length
	const toLinkCount = library.filter((g) => getAction(g.appId) === 'link' && linkTargets.has(g.appId)).length
	const totalActionCount = toCreateCount + toLinkCount
	const applyCounts = [
		toCreateCount > 0 && t('admin.steam.libraryView.applyCreate', { count: toCreateCount }),
		toLinkCount > 0 && t('admin.steam.libraryView.applyLink', { count: toLinkCount }),
	]
		.filter(Boolean)
		.join(', ')

	return {
		linkTargets,
		filterUnmatched,
		setFilterUnmatched,
		linkLoading,
		linkResults,
		librarySearch,
		setLibrarySearch,
		librarySort,
		quickImportId,
		getAction,
		setAction,
		setLinkTarget,
		handleImport,
		handleSelectAllUnmatched,
		handleQuickImport,
		handleLibrarySort,
		filteredLibrary,
		libraryPageCount,
		clampedLibraryPage,
		setLibraryPage,
		pagedLibrary,
		handleSelectVisible,
		libraryBusy,
		totalActionCount,
		applyCounts,
	}
}
