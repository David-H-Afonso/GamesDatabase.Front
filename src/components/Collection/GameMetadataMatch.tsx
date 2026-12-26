import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MetadataGameCandidate } from '@/models/api/GameMetadata'
import { metadataSourceUrl } from '@/utils/gameMetadataLinks'
import { conflictsWithLinkedSteam, metadataSourceNames } from '@/utils/gameMetadataReview'
import { safeArtworkUrl } from '@/utils/artworkImage'
import { CollectionIcon } from './CollectionIcon'

const Thumbnail = ({ url }: { url?: string | null }) => {
	const [failed, setFailed] = useState(false)
	const source = safeArtworkUrl(url)
	return (
		<span className='gdb-metadata-thumb' aria-hidden='true'>
			{source && !failed ? <img src={source} alt='' loading='lazy' onError={() => setFailed(true)} /> : <CollectionIcon name='library' />}
		</span>
	)
}
const platforms = (candidate: MetadataGameCandidate) => {
	const names = candidate.platforms.slice(0, 3).join(', ')
	return candidate.platforms.length > 3 ? `${names} +${candidate.platforms.length - 3}` : names
}

interface Props {
	candidates: MetadataGameCandidate[]
	/** False while the first lookup has not answered: an empty list is not a result yet. */
	ready: boolean
	busy: boolean
	searchName: string
	linkedAppId?: number | null
	onSearch: (name: string) => void
	onChoose: (candidate: MetadataGameCandidate) => void
}

/** Which game the information comes from, and the one place to change it for every source at once. */
export const GameMetadataMatch = ({ candidates, ready, busy, searchName, linkedAppId, onSearch, onChoose }: Props) => {
	const { t } = useTranslation()
	const id = useId()
	const selected = candidates.find((candidate) => candidate.selected)
	const others = candidates.filter((candidate) => candidate !== selected)
	const [open, setOpen] = useState(false)
	const [name, setName] = useState(searchName)
	const toggle = useRef<HTMLButtonElement>(null)
	const choosing = useRef(false)
	const expanded = ready && (open || !selected)
	useEffect(() => setName(searchName), [searchName])
	useEffect(() => {
		// The chosen row disappears with the list; keep the keyboard where the choice was made.
		if (busy || !choosing.current) return
		choosing.current = false
		if (selected) {
			setOpen(false)
			toggle.current?.focus({ preventScroll: true })
		}
	}, [busy, selected])
	if (!ready) return null
	return (
		<section className='gdb-metadata-match' aria-label={t('metadata.match.label')}>
			{selected ? (
				<div className='gdb-metadata-match__game'>
					{selected.imageUrl && <Thumbnail key={selected.imageUrl} url={selected.imageUrl} />}
					<div>
						<strong>{selected.name}</strong>
						<p>{[selected.releaseYear, platforms(selected)].filter(Boolean).join(' · ')}</p>
						<p className='gdb-metadata-match__sources'>
							{selected.sources.map((source) => {
								const url = metadataSourceUrl(source.url)
								return url ? (
									<a key={source.url} href={url} tabIndex={0} target='_blank' rel='noopener noreferrer'>
										{metadataSourceNames[source.source] ?? source.source}
									</a>
								) : null
							})}
						</p>
					</div>
					<button ref={toggle} type='button' className='gdb-text-button' aria-expanded={expanded} aria-controls={id} disabled={busy} onClick={() => setOpen((value) => !value)}>
						{t(expanded ? 'metadata.match.keep' : 'metadata.match.change')}
					</button>
				</div>
			) : (
				<p className='gdb-metadata-match__unsure' role='status'>
					{t(others.length ? 'metadata.match.unsure' : 'metadata.match.none')}
				</p>
			)}
			{expanded && (
				<div id={id} className='gdb-metadata-match__search'>
					<form
						onSubmit={(event) => {
							event.preventDefault()
							if (name.trim() && !busy) onSearch(name.trim())
						}}>
						<label htmlFor={`${id}-name`}>{t('metadata.match.searchLabel')}</label>
						<div>
							<input id={`${id}-name`} type='search' maxLength={250} value={name} onChange={(event) => setName(event.target.value)} />
							<button type='submit' className='gdb-button' disabled={busy || !name.trim()}>
								<CollectionIcon name='search' />
								{t(busy ? 'metadata.match.searching' : 'metadata.match.search')}
							</button>
						</div>
					</form>
					{others.length > 0 && (
						<ul aria-label={t('metadata.match.candidates')}>
							{others.map((candidate) => {
								const conflict = conflictsWithLinkedSteam(candidate, linkedAppId)
								return (
									<li key={candidate.sources[0].url}>
										<button
											type='button'
											disabled={busy || conflict}
											onClick={() => {
												choosing.current = true
												onChoose(candidate)
											}}>
											<Thumbnail url={candidate.imageUrl} />
											<span>
												<b>{candidate.name}</b>
												<small>
													{conflict
														? t('metadata.match.otherAppId')
														: [candidate.releaseYear, platforms(candidate), candidate.sources.map((source) => metadataSourceNames[source.source] ?? source.source).join(', ')]
																.filter(Boolean)
																.join(' · ')}
												</small>
											</span>
										</button>
									</li>
								)
							})}
						</ul>
					)}
				</div>
			)}
		</section>
	)
}
