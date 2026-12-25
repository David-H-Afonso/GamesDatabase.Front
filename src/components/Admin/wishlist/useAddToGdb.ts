import { useState, type Dispatch, type SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import { getActiveGameStatuses } from '@/services/GameStatusService/GameStatusService'
import type { GameStatus } from '@/models/api/GameStatus'
import { steamService, type SteamWishlistItem } from '@/services/SteamService/SteamService'

/** Adds one wished game to the collection, with Pending preselected when it exists. */
export function useAddToGdb(setItems: Dispatch<SetStateAction<SteamWishlistItem[]>>, setError: (message: string) => void) {
	const { t } = useTranslation()
	const [addItem, setAddItem] = useState<SteamWishlistItem>()
	const [statuses, setStatuses] = useState<GameStatus[]>([])
	const [statusId, setStatusId] = useState(0)
	const [adding, setAdding] = useState(false)

	const prepareAdd = async (item: SteamWishlistItem) => {
		setError('')
		try {
			const available = await getActiveGameStatuses()
			setStatuses(available)
			setStatusId(available.find((status) => /^(pending|pendiente)$/i.test(status.name.trim()))?.id ?? 0)
			setAddItem(item)
		} catch {
			setError(t('admin.steam.wishlist.addError'))
		}
	}

	const saveToGdb = async () => {
		if (!addItem || !statusId || adding) return
		setAdding(true)
		setError('')
		try {
			const game = await steamService.addStoreGame(addItem.appId, { wishlistStatusId: statusId })
			if (!game.gdbGameId) throw new Error('Unconfirmed game')
			setItems((current) => current.map((item) => (item.appId === addItem.appId ? { ...item, gdbGameId: game.gdbGameId } : item)))
			setAddItem(undefined)
		} catch {
			setError(t('admin.steam.wishlist.addError'))
		} finally {
			setAdding(false)
		}
	}

	return { addItem, setAddItem, statuses, statusId, setStatusId, adding, prepareAdd, saveToGdb }
}
