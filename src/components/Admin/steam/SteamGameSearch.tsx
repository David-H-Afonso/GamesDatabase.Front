import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getGames } from '@/services/GamesService/GamesService'
import type { Game } from '@/models/api/Game'

interface GameSearchProps {
	onSelect: (game: Game) => void
	selected: { gameId: number; gameName: string } | null
}

export function GameSearch({ onSelect, selected }: GameSearchProps) {
	const { t } = useTranslation()
	const [query, setQuery] = useState('')
	const [results, setResults] = useState<Game[]>([])
	const [searching, setSearching] = useState(false)
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

	const search = useCallback(async (q: string) => {
		if (q.length < 2) {
			setResults([])
			return
		}
		setSearching(true)
		try {
			const data = await getGames({ search: q, pageSize: 8, page: 1 } as any)
			setResults(data.data)
		} finally {
			setSearching(false)
		}
	}, [])

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const q = e.target.value
		setQuery(q)
		if (timerRef.current) clearTimeout(timerRef.current)
		timerRef.current = setTimeout(() => search(q), 300)
	}

	const handleSelect = (game: Game) => {
		onSelect(game)
		setQuery(game.name)
		setResults([])
	}

	return (
		<div className='game-search'>
			{selected && <span className='game-search-selected'>→ {selected.gameName}</span>}
			<input className='game-search-input' type='text' placeholder={t('admin.steam.libraryView.gameSearchPlaceholder')} value={query} onChange={handleChange} autoComplete='off' />
			{searching && <span className='game-search-loading'>...</span>}
			{results.length > 0 && (
				<ul className='game-search-results'>
					{results.map((g) => (
						<li key={g.id} onClick={() => handleSelect(g)}>
							{g.name}
						</li>
					))}
				</ul>
			)}
		</div>
	)
}
