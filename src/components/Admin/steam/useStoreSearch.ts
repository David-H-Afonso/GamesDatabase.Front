import { useCallback, useRef, useState, type ChangeEvent } from 'react'
import { useAppDispatch } from '@/store/hooks'
import { fetchSteamLibrary } from '@/store/features/steam/steamSlice'
import { steamService, type SteamStoreSearchResult } from '@/services/SteamService/SteamService'

export const useStoreSearch = () => {
	const dispatch = useAppDispatch()
	const [storeQuery, setStoreQuery] = useState('')
	const [storeResults, setStoreResults] = useState<SteamStoreSearchResult[]>([])
	const [storeLoading, setStoreLoading] = useState(false)
	const [storeSearched, setStoreSearched] = useState(false)
	const [storeAdding, setStoreAdding] = useState<Set<number>>(new Set())
	const [storeAdded, setStoreAdded] = useState<Map<number, 'created' | 'exists' | 'error'>>(new Map())
	const storeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

	const handleStoreSearch = useCallback(async (q: string) => {
		if (q.trim().length < 2) {
			setStoreResults([])
			setStoreSearched(false)
			return
		}
		setStoreLoading(true)
		try {
			const results = await steamService.searchStore(q.trim())
			setStoreResults(results)
			setStoreSearched(true)
		} catch {
			setStoreResults([])
		} finally {
			setStoreLoading(false)
		}
	}, [])

	const handleStoreQueryChange = (e: ChangeEvent<HTMLInputElement>) => {
		const q = e.target.value
		setStoreQuery(q)
		if (storeTimerRef.current) clearTimeout(storeTimerRef.current)
		storeTimerRef.current = setTimeout(() => handleStoreSearch(q), 400)
	}

	const handleAddStoreGame = async (appId: number) => {
		setStoreAdding((prev) => new Set(prev).add(appId))
		try {
			const storeGame = storeResults.find((game) => game.appId === appId)
			const result = await steamService.addStoreGame(appId, {
				heroUrl: storeGame?.heroUrl ?? storeGame?.coverUrl,
				coverUrl: storeGame?.coverUrl,
			})
			setStoreAdded((prev) => new Map(prev).set(appId, result.action === 'created' ? 'created' : result.action === 'linked' ? 'exists' : 'error'))
			if (result.action === 'created') await dispatch(fetchSteamLibrary())
		} catch {
			setStoreAdded((prev) => new Map(prev).set(appId, 'error'))
		} finally {
			setStoreAdding((prev) => {
				const s = new Set(prev)
				s.delete(appId)
				return s
			})
		}
	}

	return { storeQuery, storeResults, storeLoading, storeSearched, storeAdding, storeAdded, handleStoreQueryChange, handleAddStoreGame }
}
