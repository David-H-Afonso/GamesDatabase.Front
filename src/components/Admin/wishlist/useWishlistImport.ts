import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService, type SteamWishlistImportResult } from '@/services/SteamService/SteamService'
import { parseWishlistFile, type WishlistFile } from './wishlistFile'

export function useWishlistImport(setError: (message: string) => void, refresh: () => Promise<void>) {
	const { t } = useTranslation()
	const [pending, setPending] = useState<WishlistFile | null>(null)
	const [saving, setSaving] = useState(false)
	const [steamImporting, setSteamImporting] = useState(false)
	const [result, setResult] = useState<SteamWishlistImportResult | null>(null)

	const chooseFile = async (file?: File) => {
		setPending(null)
		setResult(null)
		setError('')
		if (!file) return
		try {
			if (file.size > 1_000_000) throw new Error('invalid')
			setPending(parseWishlistFile(await file.text()))
		} catch {
			setError(t('admin.steam.wishlist.invalidFile'))
		}
	}

	const importItems = async (complete: boolean) => {
		if (!pending || saving || (complete && pending.complete === false)) return
		if (complete && !window.confirm(t('admin.steam.wishlist.replaceConfirm', { count: pending.items.length }))) return
		setSaving(true)
		setError('')
		try {
			setResult(await steamService.importWishlist(pending.items, complete, pending.steamId, pending.analysisCountry))
			setPending(null)
			await refresh()
		} catch {
			setError(t('admin.steam.wishlist.importError'))
		} finally {
			setSaving(false)
		}
	}

	const importFromSteam = async () => {
		if (steamImporting) return
		setSteamImporting(true)
		setError('')
		setResult(null)
		try {
			setResult(await steamService.importWishlistFromSteam())
			await refresh()
		} catch (failure) {
			const code = failure instanceof Error && 'code' in failure ? failure.code : undefined
			setError(
				code === 'steamWishlistBlocked'
					? t('admin.steam.wishlist.steamImportBlocked')
					: code === 'steamWishlistUnknown'
						? t('admin.steam.wishlist.steamImportUnknown')
						: t('admin.steam.wishlist.steamImportError')
			)
		} finally {
			setSteamImporting(false)
		}
	}

	return { pending, saving, steamImporting, result, chooseFile, importItems, importFromSteam }
}
