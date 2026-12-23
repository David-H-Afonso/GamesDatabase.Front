import { useCallback, useEffect, useRef, useState } from 'react'
import { steamService } from '@/services/SteamService/SteamService'
import { preloadArtwork, safeArtworkUrl } from '@/utils/artworkImage'
import type { GameEditorDraft } from '@/utils/gameEditor'
import type { GameArtworkRole, SteamHeroOption } from '@/models/api/SteamArtwork'

/** Explicit single-flight reads; candidates stay local until the editor saves. */
export const useSteamArtworkDraft = (draft: GameEditorDraft, onCandidate: (role: GameArtworkRole, url: string) => void) => {
	const latest = useRef({ draft, onCandidate }),
		request = useRef<AbortController | null>(null)
	latest.current = { draft, onCandidate }
	const [loading, setLoading] = useState<GameArtworkRole | null>(null),
		[failed, setFailed] = useState<GameArtworkRole | null>(null)
	const [heroChoices, setHeroChoices] = useState<{ steamAppId: string; options: SteamHeroOption[] } | null>(null)
	const heroOptions = heroChoices?.steamAppId === draft.steamAppId ? heroChoices.options : []
	useEffect(() => {
		setLoading(null)
		setFailed(null)
		setHeroChoices(null)
		return () => {
			request.current?.abort()
			request.current = null
		}
	}, [draft.steamAppId])
	const resolveArtwork = useCallback(async (role: GameArtworkRole, optionUrl?: string) => {
		const before = latest.current.draft,
			appId = Number(before.steamAppId)
		if (request.current || !Number.isSafeInteger(appId) || appId <= 0 || appId > 2147483647) return
		const controller = new AbortController()
		request.current = controller
		setLoading(role)
		setFailed(null)
		if (role === 'hero' && !optionUrl) setHeroChoices(null)
		const isCurrent = () =>
			!controller.signal.aborted && request.current === controller && latest.current.draft.steamAppId === before.steamAppId && latest.current.draft[role] === before[role]
		try {
			for (let attempt = 0; attempt < (role === 'logo' ? 3 : 1); attempt++) {
				if (!isCurrent()) return
				try {
					const assets = optionUrl ? null : await steamService.getAppArtwork(appId, controller.signal, role)
					if (!isCurrent()) return
					if (role === 'hero' && assets?.heroOptions?.length === 2) {
						const [store, panorama] = assets.heroOptions
						const storeUrl = safeArtworkUrl(store.url),
							panoramaUrl = safeArtworkUrl(panorama.url)
						if (storeUrl && panoramaUrl && storeUrl !== panoramaUrl) {
							setHeroChoices({
								steamAppId: before.steamAppId,
								options: [
									{ ...store, url: storeUrl },
									{ ...panorama, url: panoramaUrl },
								],
							})
							return
						}
					}
					const candidate = safeArtworkUrl(optionUrl ?? assets?.[`${role}Url`])
					if (candidate && (await preloadArtwork(candidate, controller.signal))) {
						if (isCurrent()) latest.current.onCandidate(role, candidate)
						return
					}
				} catch {
					if (controller.signal.aborted) return
				}
			}
			if (isCurrent()) setFailed(role)
		} finally {
			if (request.current === controller) {
				request.current = null
				setLoading(null)
			}
		}
	}, [])
	const refresh = (role: GameArtworkRole) => resolveArtwork(role)
	const chooseHero = (url: string) => {
		if (heroChoices?.steamAppId === latest.current.draft.steamAppId && heroOptions.some((option) => option.url === url)) return resolveArtwork('hero', url)
	}
	return { loading, failed, refresh, heroOptions, chooseHero }
}
