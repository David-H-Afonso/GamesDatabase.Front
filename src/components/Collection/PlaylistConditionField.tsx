import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlaylistConditions } from '@/models/api/Playlist'
import type { NameSearch } from '@/models/api/NameSearch'
import type { PlaylistCondition } from '@/utils/playlistConditions'
import { playlistNameSearch, type RuleCatalogs } from '@/utils/playlistRules'
import { MultiSelectField } from './MultiSelectField'
import { NameSearchField, type NameSearchFieldHandle } from './NameSearchField'

const yearHelp: Record<string, string> = {
	gotyYear: 'gallery.templates.goty.description',
	playedYear: 'gallery.templates.playedYear.description',
	releaseYear: 'gallery.templates.releaseYear.description',
}
const number = (value: string) => (value === '' ? undefined : Number(value))

interface Props {
	condition: PlaylistCondition
	value: PlaylistConditions
	onChange: (patch: Partial<PlaylistConditions>) => void
	catalogs: RuleCatalogs
	nameRef: Ref<NameSearchFieldHandle>
	onEffectiveName: (value: NameSearch) => void
}
/** The control that edits one condition of an automatic playlist. */
export const PlaylistConditionField = ({ condition, value, onChange, catalogs, nameRef, onEffectiveName }: Props) => {
	const { t } = useTranslation()
	const label = t(condition.label)
	switch (condition.kind) {
		case 'name':
			return (
				<NameSearchField
					ref={nameRef}
					value={playlistNameSearch(value)}
					exact
					onChange={(nameSearch) => onChange({ nameSearch, search: undefined })}
					onEffectiveChange={onEffectiveName}
				/>
			)
		case 'options': {
			const selected = (value[condition.field] as number[] | undefined) ?? []
			return (
				<MultiSelectField
					label={label}
					selected={selected}
					options={(catalogs[condition.catalog] ?? []).map((option) => ({ id: option.id, label: option.name }))}
					onChange={(ids) => onChange({ [condition.field]: ids })}
					initiallyOpen={!selected.length}
				/>
			)
		}
		case 'yesNo':
			return (
				<label className='gdb-condition__inline'>
					{label}
					<select value={String(value[condition.field] ?? true)} onChange={(event) => onChange({ [condition.field]: event.target.value === 'true' })}>
						<option value='true'>{t('gallery.rules.yes')}</option>
						<option value='false'>{t('gallery.rules.no')}</option>
					</select>
				</label>
			)
		case 'flag':
			return (
				<div className='gdb-condition__flag'>
					<strong>{label}</strong>
					{condition.field === 'upcomingReleases' && <p className='gdb-hint'>{t('gallery.rules.upcomingHelp', { timeZone: value.releaseTimeZone })}</p>}
				</div>
			)
		case 'year':
			return (
				<>
					<label className='gdb-condition__inline'>
						{label}
						<input
							type='number'
							inputMode='numeric'
							min={1900}
							max={2100}
							required
							value={(value[condition.field] as number | undefined) || ''}
							onChange={(event) => onChange({ [condition.field]: Number(event.target.value) })}
						/>
					</label>
					{yearHelp[condition.id] && <p className='gdb-hint'>{t(yearHelp[condition.id])}</p>}
				</>
			)
		default: {
			const dates = condition.kind === 'dates'
			return (
				<div className={`gdb-condition__range${dates ? ' is-dates' : ''}`} role='group' aria-label={label}>
					<strong>{label}</strong>
					{(['from', 'to'] as const).map((end) => {
						const field = condition[end]
						return (
							<label key={end}>
								<span>{t(`gallery.rules.${end}`)}</span>
								<input
									type={dates ? 'date' : 'number'}
									aria-label={t(`gallery.rules.${end}Label`, { label })}
									{...(condition.kind === 'range' ? { min: condition.min, max: condition.max, step: condition.step ?? 1, inputMode: 'decimal' as const } : {})}
									value={(value[field] as string | number | undefined) ?? ''}
									onChange={(event) => onChange({ [field]: dates ? event.target.value || undefined : number(event.target.value) })}
								/>
							</label>
						)
					})}
				</div>
			)
		}
	}
}
