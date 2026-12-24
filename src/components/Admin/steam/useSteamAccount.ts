import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppDispatch } from '@/store/hooks'
import { unlinkSteam } from '@/store/features/steam/steamSlice'
import { setSteamProfile } from '@/store/features/auth/authSlice'
import { steamService } from '@/services/SteamService/SteamService'
import type { Notify } from './notify'

/** Connecting and disconnecting the Steam account. */
export const useSteamAccount = (notify: Notify, onUnlinked: () => void) => {
	const dispatch = useAppDispatch()
	const { t } = useTranslation()
	const [unlinkConfirmOpen, setUnlinkConfirmOpen] = useState(false)
	const [manualSteamId, setManualSteamId] = useState('')
	const [manualLinkLoading, setManualLinkLoading] = useState(false)

	const handleConnectSteam = async () => {
		try {
			const { url } = await steamService.getLinkUrl()
			if (window.electronAPI?.isElectron) {
				await window.electronAPI.openExternal(url)
			} else {
				window.location.href = url
			}
		} catch {
			notify(t('admin.steam.account.connectError'), false)
		}
	}

	const handleManualLink = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const steamId = manualSteamId.trim()
		if (!steamId) {
			notify(t('admin.steam.account.manualEnterId'), false)
			return
		}

		setManualLinkLoading(true)
		try {
			const linkedProfile = await steamService.linkManually(steamId)
			dispatch(
				setSteamProfile({
					steamId: linkedProfile.steamId,
					steamNickname: linkedProfile.steamNickname,
					steamAvatarUrl: linkedProfile.steamAvatarUrl,
				})
			)
			setManualSteamId('')
			notify(t('admin.steam.account.linkedOk'), true)
		} catch {
			notify(t('admin.steam.account.linkFailed'), false)
		} finally {
			setManualLinkLoading(false)
			setTimeout(() => notify(null), 4000)
		}
	}

	const handleUnlink = async () => {
		setUnlinkConfirmOpen(false)
		try {
			await dispatch(unlinkSteam()).unwrap()
			dispatch(setSteamProfile(null))
			onUnlinked()
			notify(t('admin.steam.account.unlinkedOk'), true)
		} catch {
			notify(t('admin.steam.account.unlinkError'), false)
		}
		setTimeout(() => notify(null), 3000)
	}

	return { unlinkConfirmOpen, setUnlinkConfirmOpen, manualSteamId, setManualSteamId, manualLinkLoading, handleConnectSteam, handleManualLink, handleUnlink }
}
