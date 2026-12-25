import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService } from '@/services/SteamService/SteamService'

/** Connection code and the same-window session handshake with the DealForge extension. */
export function useDealForge(setError: (message: string) => void) {
	const { t } = useTranslation()
	const [pairing, setPairing] = useState<string>()
	const [copyStatus, setCopyStatus] = useState('')

	useEffect(() => {
		let busy = false
		const origin = window.location.origin
		const handle = async (event: MessageEvent) => {
			const { type, challenge } = event.data ?? {}
			if (
				event.source !== window ||
				event.origin !== origin ||
				type !== 'dealforge:session-challenge' ||
				typeof challenge !== 'string' ||
				!/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
				busy
			)
				return
			busy = true
			try {
				const session = await steamService.startDealForgeSession(challenge)
				window.postMessage({ type: 'dealforge:session-response', challenge, ...session }, origin)
			} catch {
				window.postMessage({ type: 'dealforge:session-response', challenge }, origin)
			} finally {
				busy = false
			}
		}
		window.addEventListener('message', handle)
		window.postMessage('dealforge:gdb-ready', origin)
		return () => window.removeEventListener('message', handle)
	}, [])

	const pairBrowser = async () => {
		setError('')
		try {
			setCopyStatus('')
			setPairing(await steamService.pairWishlistBrowser())
		} catch {
			setError(t('admin.steam.wishlist.pairError'))
		}
	}

	const copyPairing = async (code: string) => {
		try {
			await navigator.clipboard.writeText(code)
			setCopyStatus(t('admin.steam.wishlist.pairCopied'))
		} catch {
			setCopyStatus(t('admin.steam.wishlist.pairHelp'))
		}
	}

	return { pairing, copyStatus, pairBrowser, copyPairing }
}
