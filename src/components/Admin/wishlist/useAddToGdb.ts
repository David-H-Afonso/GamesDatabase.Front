import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import { getActiveGameStatuses } from '@/services/GameStatusService/GameStatusService'
import type { GameStatus } from '@/models/api/GameStatus'
import { steamService, type SteamWishlistItem } from '@/services/SteamService/SteamService'

/** Adds one or several wished games to the collection, with Pending preselected when it exists. */
export function useAddToGdb(setItems: Dispatch<SetStateAction<SteamWishlistItem[]>>, setError: (message: string) => void) {
	const { t } = useTranslation()
	const [addItems, setAddItems] = useState<SteamWishlistItem[]>([])
	const [statuses, setStatuses] = useState<GameStatus[]>([])
	const [statusId, setStatusId] = useState(0)
	const [adding, setAdding] = useState(false)
	const [current, setCurrent] = useState(0)
	const stopped = useRef(false)
	const stopAdding = () => {
		stopped.current = true
	}
	// Leaving the page ends the batch after the game in progress.
	useEffect(() => stopAdding, [])

	const prepareAdd = async (chosen: SteamWishlistItem[]) => {
		setError('')
		try {
			const available = await getActiveGameStatuses()
			setStatuses(available)
			setStatusId(available.find((status) => /^(pending|pendiente)$/i.test(status.name.trim()))?.id ?? 0)
			setAddItems(chosen)
		} catch {
			setError(t('admin.steam.wishlist.addError'))
		}
	}

	/** One at a time: each add asks Steam for its data. Those that fail stay in the sheet to try again. */
	const saveToGdb = async () => {
		if (!addItems.length || !statusId || adding) return
		stopped.current = false
		setAdding(true)
		setError('')
		const failed: SteamWishlistItem[] = []
		for (const [index, { appId }] of addItems.entries()) {
			if (stopped.current) break
			setCurrent(index)
			try {
				const { gdbGameId } = await steamService.addStoreGame(appId, { wishlistStatusId: statusId })
				if (!gdbGameId) throw new Error('Unconfirmed game')
				setItems((items) => items.map((item) => (item.appId === appId ? { ...item, gdbGameId } : item)))
			} catch {
				failed.push(addItems[index])
			}
		}
		if (failed.length)
			setError(
				addItems.length === 1
					? t('admin.steam.wishlist.addError')
					: t('admin.steam.wishlist.addSomeError', { count: failed.length, names: failed.map((item) => item.name).join(', ') })
			)
		setAddItems(failed)
		setCurrent(0)
		setAdding(false)
	}

	return { addItems, setAddItems, statuses, statusId, setStatusId, adding, current, prepareAdd, saveToGdb, stopAdding }
}
