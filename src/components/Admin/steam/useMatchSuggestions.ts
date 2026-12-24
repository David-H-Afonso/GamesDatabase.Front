import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppDispatch } from '@/store/hooks'
import { markSteamGameLinked } from '@/store/features/steam/steamSlice'
import { steamService, type SteamMatchSuggestion } from '@/services/SteamService/SteamService'
import type { Notify } from './notify'

export const suggestionKey = (suggestion: SteamMatchSuggestion) => `${suggestion.steamAppId}:${suggestion.gdbGameId}`

/** Suggested links between Steam (the library or the store) and games already in GDB. */
export const useMatchSuggestions = (source: 'library' | 'store', active: boolean, notify: Notify) => {
	const dispatch = useAppDispatch()
	const { t } = useTranslation()
	const [suggestions, setSuggestions] = useState<SteamMatchSuggestion[]>([])
	const [loading, setLoading] = useState(false)
	const [dismissing, setDismissing] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [query, setQuery] = useState('')
	const [selected, setSelected] = useState<Set<string>>(new Set())
	const errors = source === 'store' ? 'admin.steam.storeSuggestions' : 'admin.steam.suggestionsView'

	const load = async () => {
		setLoading(true)
		setError(null)
		setSelected(new Set())
		try {
			setSuggestions(await (source === 'store' ? steamService.getStoreMatchSuggestions() : steamService.getMatchSuggestions()))
		} catch (e) {
			setError(e instanceof Error ? e.message : t(`${errors}.loadError`))
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		if (active && suggestions.length === 0 && !loading && !error) void load()
	}, [active])

	const remove = (toRemove: SteamMatchSuggestion[]) => {
		const keys = new Set(toRemove.map(suggestionKey))
		setSuggestions((current) => current.filter((suggestion) => !keys.has(suggestionKey(suggestion))))
		setSelected((current) => new Set([...current].filter((key) => !keys.has(key))))
	}

	const needle = query.trim().toLowerCase()
	const filtered = suggestions.filter((s) => !needle || s.steamName.toLowerCase().includes(needle) || s.gdbGameName.toLowerCase().includes(needle))
	const chosen = filtered.filter((s) => selected.has(suggestionKey(s)))

	const link = async (suggestion: SteamMatchSuggestion) => {
		try {
			await steamService.linkGame(suggestion.steamAppId, suggestion.gdbGameId)
			remove([suggestion])
			dispatch(markSteamGameLinked({ appId: suggestion.steamAppId, gameId: suggestion.gdbGameId, gameName: suggestion.gdbGameName }))
		} catch {
			// It stays in the list; say why nothing happened.
			notify(t('admin.steam.libraryView.linkError', { game: suggestion.steamName, target: suggestion.gdbGameName }), false)
		}
	}

	const linkSelected = async () => {
		for (const suggestion of chosen) await link(suggestion)
		setSelected(new Set())
	}

	const dismissSelected = async () => {
		if (chosen.length === 0) return
		setDismissing(true)
		setError(null)
		try {
			await steamService.dismissMatchSuggestions(chosen.map((s) => ({ steamAppId: s.steamAppId, gdbGameId: s.gdbGameId })))
			remove(chosen)
		} catch (e) {
			setError(e instanceof Error ? e.message : t(`${errors}.dismissError`))
		} finally {
			setDismissing(false)
		}
	}

	const toggle = (suggestion: SteamMatchSuggestion) => {
		const key = suggestionKey(suggestion)
		setSelected((current) => {
			const next = new Set(current)
			if (next.has(key)) next.delete(key)
			else next.add(key)
			return next
		})
	}

	const toggleAll = () => {
		const visible = filtered.map(suggestionKey)
		const all = visible.every((key) => selected.has(key))
		setSelected((current) => {
			const next = new Set(current)
			for (const key of visible) {
				if (all) next.delete(key)
				else next.add(key)
			}
			return next
		})
	}

	return { source, suggestions, filtered, loading, dismissing, error, query, setQuery, selected, load, link, linkSelected, dismissSelected, toggle, toggleAll }
}
