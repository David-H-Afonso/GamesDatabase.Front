import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRuleCatalogs } from '@/hooks'
import type { PlaylistConditions, PlaylistPreview, PlaylistRules } from '@/models/api/Playlist'
import type { NameSearch } from '@/models/api/NameSearch'
import { previewPlaylist } from '@/services/PlaylistService/PlaylistService'
import {
	activeConditions,
	blankConditions,
	conditionDefaults,
	conditionGroups,
	conditionSets,
	exclusiveYears,
	playlistConditions,
	withConditionSets,
	withoutCondition,
	type PlaylistCondition,
} from '@/utils/playlistConditions'
import { describePlaylistRules, playlistNameSearch } from '@/utils/playlistRules'
import { useAppSelector } from '@/store/hooks'
import type { NameSearchFieldHandle } from './NameSearchField'
import { PlaylistConditionField } from './PlaylistConditionField'
import { CollectionIcon } from './CollectionIcon'
import { GameArtwork } from './GameArtwork'
import './PlaylistRulesFields.scss'

export interface PlaylistRulesFieldsHandle {
	getValue: () => PlaylistRules
}
interface Props {
	rules: PlaylistRules
	onChange: (rules: PlaylistRules) => void
	maxLength?: number | null
	requireNameTerm?: boolean
	/** Names for the games that were added or taken out by hand. */
	knownGames?: ReadonlyArray<{ id: number; name: string }>
}
interface Block {
	key: number
	value: PlaylistConditions
	/** The conditions on screen, in the order they were added; some may still be blank. */
	shown: string[]
}
/** The API takes the first set and ten more. */
const maxBlocks = 11
const sortOptions: PlaylistRules['sortBy'][] = [
	'Name',
	'Grade',
	'EffectiveGrade',
	'EffectivePlayedDate',
	'Critic',
	'Metacritic',
	'Steam',
	'Score',
	'Released',
	'Added',
	'Updated',
	'Story',
	'Completion',
	'Playtime',
	'Position',
]
const conditionById = new Map(playlistConditions.map((condition) => [condition.id, condition]))
const withName = (value: PlaylistConditions, name?: NameSearch): PlaylistConditions => {
	const nameSearch = name ?? playlistNameSearch(value)
	return { ...value, search: undefined, nameSearch: nameSearch.includeTerms.length || nameSearch.excludeTerms.length ? nameSearch : undefined }
}

export const PlaylistRulesFields = forwardRef<PlaylistRulesFieldsHandle, Props>(function PlaylistRulesFields(
	{ rules, onChange, maxLength = null, requireNameTerm = false, knownGames },
	ref
) {
	const { t } = useTranslation()
	const catalogs = useRuleCatalogs()
	const storedGames = useAppSelector((state) => state.games.games)
	const nextKey = useRef(0)
	const newBlock = (value: PlaylistConditions): Block => ({ key: nextKey.current++, value, shown: activeConditions(value).map((condition) => condition.id) })
	const [blocks, setBlocks] = useState<Block[]>(() =>
		conditionSets(rules).map((value, index) => {
			const block = newBlock(value)
			return requireNameTerm && !index && !block.shown.includes('name') ? { ...block, shown: ['name', ...block.shown] } : block
		})
	)
	const root = useRef<HTMLDivElement>(null)
	const names = useRef(new Map<number, NameSearchFieldHandle>())
	// What is typed in the name fields counts before it is confirmed as a term.
	const [typedNames, setTypedNames] = useState<Record<number, NameSearch>>({})
	const [added, setAdded] = useState<string>()
	const [preview, setPreview] = useState<{ value: PlaylistPreview | null; loading: boolean; error: boolean }>({ value: null, loading: true, error: false })

	const effective = withConditionSets(
		rules,
		blocks.map((block) => withName(block.value, block.shown.includes('name') ? typedNames[block.key] : undefined))
	)
	const signature = JSON.stringify(effective)
	const missingNameTerm = requireNameTerm && !(typedNames[blocks[0].key] ?? playlistNameSearch(blocks[0].value)).includeTerms.length
	const invalidYear = blocks.some(({ value, shown }) =>
		shown.some((id) => {
			const condition = conditionById.get(id)!
			const year = condition.kind === 'year' ? (value[condition.field] as number | undefined) : undefined
			return year != null && (year < 1900 || year > 2100 || !Number.isInteger(year))
		})
	)
	useImperativeHandle(ref, () => ({
		getValue: () =>
			withConditionSets(
				rules,
				blocks.map((block) => withName(block.value, block.shown.includes('name') ? names.current.get(block.key)?.getValue() : undefined))
			),
	}))
	useEffect(() => {
		if (missingNameTerm || invalidYear) return
		const controller = new AbortController()
		setPreview({ value: null, loading: true, error: false })
		const timer = setTimeout(() => {
			void previewPlaylist(JSON.parse(signature) as PlaylistRules, maxLength, 5, controller.signal)
				.then((value) => {
					if (!controller.signal.aborted) setPreview({ value, loading: false, error: false })
				})
				.catch(() => {
					if (!controller.signal.aborted) setPreview({ value: null, loading: false, error: true })
				})
		}, 180)
		return () => {
			clearTimeout(timer)
			controller.abort()
		}
	}, [signature, maxLength, missingNameTerm, invalidYear])
	useEffect(() => {
		if (added) root.current?.querySelector<HTMLElement>(`[data-condition="${added}"] :is(input, select, summary)`)?.focus()
	}, [added])

	const update = (patch: Partial<PlaylistRules>) => onChange({ ...rules, ...patch })
	const changeBlocks = (next: Block[]) => {
		setBlocks(next)
		onChange(
			withConditionSets(
				rules,
				next.map((block) => withName(block.value))
			)
		)
	}
	const changeBlock = (key: number, change: (block: Block) => Block) => changeBlocks(blocks.map((block) => (block.key === key ? change(block) : block)))
	const addCondition = (block: Block, condition: PlaylistCondition) => {
		changeBlock(block.key, (current) => ({ ...current, shown: [...current.shown, condition.id], value: { ...current.value, ...conditionDefaults(condition) } }))
		setAdded(`${block.key}-${condition.id}`)
	}
	const removeCondition = (block: Block, condition: PlaylistCondition) =>
		changeBlock(block.key, (current) => ({ ...current, shown: current.shown.filter((id) => id !== condition.id), value: withoutCondition(current.value, condition) }))

	const several = blocks.length > 1
	const priorities = rules.statusPriorityIds?.length ? rules.statusPriorityIds : rules.statusIds
	const move = (index: number, delta: number) => {
		const ids = [...priorities],
			next = index + delta
		if (next >= 0 && next < ids.length) {
			;[ids[index], ids[next]] = [ids[next], ids[index]]
			update({ statusPriorityIds: ids })
		}
	}
	const gameName = (id: number) => [...(knownGames ?? []), ...storedGames].find((game) => game.id === id)?.name ?? `#${id}`
	const handpicked = (field: 'includedGameIds' | 'excludedGameIds', title: string, action: string) =>
		Boolean(rules[field]?.length) && (
			<div className='gdb-rule-exclusions'>
				<h4>{title}</h4>
				{rules[field]!.map((id) => (
					<div key={id}>
						<span>{gameName(id)}</span>
						<button
							type='button'
							className='gdb-text-button'
							aria-label={`${action}: ${gameName(id)}`}
							onClick={() => update({ [field]: rules[field]?.filter((value) => value !== id) })}>
							{action}
						</button>
					</div>
				))}
			</div>
		)
	return (
		<div className='gdb-rules-fields' ref={root}>
			<section className='gdb-rules-section'>
				<div className='gdb-rules-section__heading'>
					<h3>{t('gallery.rules.contentHeading')}</h3>
				</div>
				{requireNameTerm && <p className='gdb-hint'>{t('gallery.templates.saga.help')}</p>}
				{several && <p className='gdb-hint'>{t('gallery.rules.alternativeHelp')}</p>}
				{blocks.map((block, index) => (
					<div key={block.key} className='gdb-condition-block' role='group' aria-label={`${t(index ? 'gallery.rules.orMeetsAll' : 'gallery.rules.meetsAll')} (${index + 1})`}>
						{index > 0 && <span className='gdb-condition-block__or'>{t('gallery.rules.or')}</span>}
						<div className={several ? 'gdb-condition-block__box' : undefined}>
							{several && (
								<header>
									<strong>{t(index ? 'gallery.rules.orMeetsAll' : 'gallery.rules.meetsAll')}</strong>
									<button
										type='button'
										className='gdb-icon-button'
										aria-label={t('gallery.rules.duplicateAlternative')}
										title={t('gallery.rules.duplicateAlternative')}
										disabled={blocks.length >= maxBlocks || !activeConditions(block.value).length}
										onClick={() => {
											const copy = newBlock(structuredClone(withName(block.value, names.current.get(block.key)?.getValue())))
											changeBlocks([...blocks.slice(0, index + 1), copy, ...blocks.slice(index + 1)])
										}}>
										<CollectionIcon name='copy' />
									</button>
									<button
										type='button'
										className='gdb-icon-button'
										aria-label={t('gallery.rules.removeAlternative')}
										title={t('gallery.rules.removeAlternative')}
										onClick={() => changeBlocks(blocks.filter((value) => value.key !== block.key))}>
										<CollectionIcon name='trash' />
									</button>
								</header>
							)}
							{block.shown.map((id) => {
								const condition = conditionById.get(id)!
								const fixed = requireNameTerm && !index && id === 'name'
								return (
									<div key={id} className='gdb-condition' data-condition={`${block.key}-${id}`}>
										<div className='gdb-condition__field'>
											<PlaylistConditionField
												condition={condition}
												value={block.value}
												catalogs={catalogs}
												nameRef={(handle) => {
													if (handle) names.current.set(block.key, handle)
													else names.current.delete(block.key)
												}}
												onEffectiveName={(name) => setTypedNames((current) => ({ ...current, [block.key]: name }))}
												onChange={(patch) => changeBlock(block.key, (current) => ({ ...current, value: { ...current.value, ...patch } }))}
											/>
										</div>
										{!fixed && (
											<button
												type='button'
												className='gdb-icon-button'
												aria-label={t('gallery.rules.removeCondition', { label: t(condition.label) })}
												title={t('gallery.rules.removeCondition', { label: t(condition.label) })}
												onClick={() => removeCondition(block, condition)}>
												<CollectionIcon name='close' />
											</button>
										)}
									</div>
								)
							})}
							{!block.shown.length && <p className='gdb-hint'>{t(several ? 'gallery.rules.emptyAlternative' : 'gallery.rules.noConditions')}</p>}
							<div className='gdb-condition-add'>
								<CollectionIcon name='plus' />
								<select
									aria-label={t('gallery.rules.addCondition')}
									value=''
									onChange={(event) => {
										const condition = conditionById.get(event.target.value)
										if (condition) addCondition(block, condition)
									}}>
									<option value=''>{t('gallery.rules.addCondition')}</option>
									{conditionGroups.map((group) => (
										<optgroup key={group} label={t(`gallery.rules.group${group}`)}>
											{playlistConditions
												.filter((condition) => condition.group === group && !block.shown.includes(condition.id))
												.map((condition) => (
													<option key={condition.id} value={condition.id} disabled={exclusiveYears.includes(condition.id) && exclusiveYears.some((id) => block.shown.includes(id))}>
														{t(condition.label)}
													</option>
												))}
										</optgroup>
									))}
								</select>
							</div>
						</div>
					</div>
				))}
				{blocks.length < maxBlocks && (several || blocks[0].shown.length > 0) && (
					<button type='button' className='gdb-text-button gdb-condition-or' onClick={() => changeBlocks([...blocks, newBlock(blankConditions())])}>
						<CollectionIcon name='plus' />
						{t('gallery.rules.addAlternative')}
					</button>
				)}
			</section>
			<section className='gdb-rules-section'>
				<h3>{t('gallery.rules.orderLimits')}</h3>
				<div className='gdb-form-grid'>
					<label>
						{t('gallery.rules.sortBy')}
						<select value={rules.sortBy} onChange={(event) => update({ sortBy: event.target.value as PlaylistRules['sortBy'] })}>
							{sortOptions.map((value) => (
								<option key={value} value={value}>
									{t(`gallery.rules.sort${value}`)}
								</option>
							))}
						</select>
					</label>
					<label>
						{t('gallery.rules.resultLimit')}
						<input
							type='number'
							min={1}
							placeholder={t('gallery.rules.unlimited')}
							value={rules.limit ?? ''}
							onChange={(event) => update({ limit: event.target.value === '' ? undefined : Number(event.target.value) })}
						/>
					</label>
				</div>
				{(rules.sortBy === 'Metacritic' || rules.sortBy === 'Steam') && <p className='gdb-hint'>{t('gallery.rules.ratingSortHelp')}</p>}
				<div className='gdb-check-options'>
					<label>
						<input type='checkbox' checked={rules.sortDescending} onChange={(event) => update({ sortDescending: event.target.checked })} />
						{t('gallery.rules.descending')}
					</label>
					<label>
						<input
							type='checkbox'
							checked={rules.groupByStatus ?? false}
							onChange={(event) =>
								update({
									groupByStatus: event.target.checked,
									...(event.target.checked && !priorities.length ? { statusPriorityIds: catalogs.statuses.map((value) => value.id) } : {}),
								})
							}
						/>
						{t('gallery.rules.groupByStatus')}
					</label>
				</div>
				{rules.groupByStatus && (
					<div className='gdb-status-priorities'>
						{priorities.map((id, index) => (
							<div key={id}>
								<span>{catalogs.statuses.find((value) => value.id === id)?.name ?? `#${id}`}</span>
								<button type='button' className='gdb-icon-button' aria-label={t('gallery.home.moveUp')} disabled={!index} onClick={() => move(index, -1)}>
									<CollectionIcon name='up' />
								</button>
								<button type='button' className='gdb-icon-button' aria-label={t('gallery.home.moveDown')} disabled={index === priorities.length - 1} onClick={() => move(index, 1)}>
									<CollectionIcon name='down' />
								</button>
							</div>
						))}
					</div>
				)}
				{rules.orderedGameIds.length > 0 && (
					<button type='button' className='gdb-text-button gdb-condition-or' onClick={() => update({ orderedGameIds: [] })}>
						<CollectionIcon name='refresh' />
						{t('playlists.resetOrder')}
					</button>
				)}
				{handpicked('includedGameIds', t('gallery.rules.includedGames'), t('gallery.rules.takeOut'))}
				{handpicked('excludedGameIds', t('gallery.rules.excludedGames'), t('gallery.rules.restore'))}
			</section>
			{!missingNameTerm && !invalidYear && (
				<section className='gdb-rule-preview' aria-live='polite' aria-busy={preview.loading}>
					<span className='gdb-eyebrow'>{t('gallery.rules.preview')}</span>
					{preview.loading ? (
						<p className='gdb-hint'>{t('gallery.common.loading')}</p>
					) : preview.error || !preview.value ? (
						<p className='gdb-error'>{t('gallery.rules.previewError')}</p>
					) : (
						<>
							<strong>
								{t('gallery.rules.matching', { count: preview.value.totalMatches })}
								{preview.value.totalMatches !== preview.value.returnedCount ? ` · ${t('gallery.rules.afterLimits', { count: preview.value.returnedCount })}` : ''}
							</strong>
							<p>{describePlaylistRules(effective, t, catalogs)}</p>
							<div className='gdb-rule-preview__games'>
								{preview.value.games.map((game) => (
									<span key={game.id}>
										<span className='gdb-mini-cover'>
											<GameArtwork game={game} width={100} />
										</span>
										<b>{game.name}</b>
									</span>
								))}
							</div>
						</>
					)}
				</section>
			)}
		</div>
	)
})
