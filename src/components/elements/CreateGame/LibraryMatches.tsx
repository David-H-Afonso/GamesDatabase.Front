import { useTranslation } from 'react-i18next'
import { useCollectionResource } from '@/hooks/useCollectionResource'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { getGames } from '@/services/GamesService/GamesService'
import { createNameSearch } from '@/utils/nameSearch'

/** Games of the library with the title being added. It only informs: nothing is merged or blocked. */
export const LibraryMatches = ({ name }: { name: string }) => {
	const { t } = useTranslation()
	const title = useDebouncedValue(name.trim(), 300)
	const matches = useCollectionResource(
		`library-matches:${title}`,
		(signal) => getGames({ nameSearch: createNameSearch({ includeTerms: [title], matchType: 'exact' }), sortBy: 'name', page: 1, pageSize: 3 }, signal),
		title.length >= 2
	)
	const found = title === name.trim() ? (matches.data?.data ?? []) : []
	if (!found.length) return null
	const games = found.map((game) => [game.name, [game.platformName, game.statusName].filter(Boolean).join(', ')].filter(Boolean).join(' · ')).join('; ')
	return (
		<p className='gdb-create-row__status' role='status'>
			{t('gallery.create.sameTitle', { games })}
		</p>
	)
}
