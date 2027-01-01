import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Playlist, PlaylistCreateDto, PlaylistGroup, PlaylistRules } from '@/models/api/Playlist'
import { PlaylistRulesFields, type PlaylistRulesFieldsHandle } from '@/components/Collection/PlaylistRulesFields'
import { CollectionTemplatePicker, type PlaylistTemplateId } from '@/components/Collection/CollectionTemplatePicker'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSegmentedControl } from '@/components/Collection/CollectionSegmentedControl'
import { PlaylistFolderField } from './PlaylistFolderField'
import { GameChooserSheet } from './GameChooserSheet'
import type { Game } from '@/models/api/Game'
import { blankPlaylistRules } from '@/utils/playlistRules'
import { playlistFromTemplate } from '@/utils/collectionTemplates'

const emptyDraft = (): PlaylistCreateDto => ({
	name: '',
	description: '',
	isAutomatic: false,
	maxLength: null,
	heroUrl: '',
	coverUrl: '',
	logoUrl: '',
	rules: blankPlaylistRules(),
})

export const PlaylistForm = ({
	initial,
	groups,
	onClose,
	onSave,
	draftCreated = false,
}: {
	initial?: Playlist | null
	groups: PlaylistGroup[]
	onClose: () => void
	onSave: (data: PlaylistCreateDto, groupId: number | null, gameIds?: number[]) => Promise<void>
	draftCreated?: boolean
}) => {
	const { t } = useTranslation()
	const [form, setForm] = useState<PlaylistCreateDto>(() => ({
		maxLength: initial?.maxLength ?? null,
		name: initial?.name ?? '',
		description: initial?.description ?? '',
		heroUrl: initial?.heroUrlOverride ?? '',
		coverUrl: initial?.coverUrlOverride ?? '',
		logoUrl: initial?.logoUrlOverride ?? '',
		isAutomatic: initial?.isAutomatic ?? false,
		rules: initial?.rules ? structuredClone(initial.rules) : blankPlaylistRules(),
	}))
	const [saving, setSaving] = useState(false),
		[error, setError] = useState(false),
		[nameTaken, setNameTaken] = useState(false)
	const [groupId, setGroupId] = useState(initial?.groupId ?? null)
	const [choosingTemplate, setChoosingTemplate] = useState(!initial),
		[hasDraft, setHasDraft] = useState(Boolean(initial))
	const [template, setTemplate] = useState<PlaylistTemplateId>()
	const [games, setGames] = useState<Pick<Game, 'id' | 'name'>[]>([])
	const [pickerOpen, setPickerOpen] = useState(false)
	const [moreOpen, setMoreOpen] = useState(false)
	const [missingTemplateInput, setMissingTemplateInput] = useState(false)
	const rulesFields = useRef<PlaylistRulesFieldsHandle>(null)
	const customName = useRef(false)
	const titleInput = useRef<HTMLInputElement>(null),
		chooser = useRef<HTMLDivElement>(null)
	useEffect(() => {
		if (initial) return
		if (choosingTemplate) chooser.current?.querySelector<HTMLButtonElement>('[data-template]')?.focus()
		else titleInput.current?.focus()
	}, [choosingTemplate, initial])
	const update = (key: keyof PlaylistCreateDto, value: string) => setForm((current) => ({ ...current, [key]: value }))
	const beginDraft = (draft: PlaylistCreateDto, id?: PlaylistTemplateId) => {
		customName.current = false
		setForm(draft)
		setTemplate(id)
		setGames([])
		setHasDraft(true)
		setChoosingTemplate(false)
		setError(false)
		setMissingTemplateInput(false)
	}
	const beginPlaylistTemplate = (id: PlaylistTemplateId) => {
		const draft = emptyDraft()
		if (id === 'goty' || id === 'playedYear' || id === 'releaseYear') {
			const year = new Date().getFullYear()
			beginDraft(
				{
					...draft,
					name: id === 'goty' ? `GOTY ${year}` : t(`gallery.templates.${id}.name`, { year }),
					isAutomatic: true,
					rules: {
						...blankPlaylistRules(),
						...(id === 'goty'
							? { gotyYear: year, sortBy: 'EffectiveGrade' as const }
							: id === 'playedYear'
								? { playedYear: year, sortBy: 'EffectivePlayedDate' as const }
								: { releaseYear: year, sortBy: 'Metacritic' as const }),
						sortDescending: true,
					},
				},
				id
			)
		} else if (id === 'saga') {
			beginDraft({ ...draft, isAutomatic: true, rules: { ...blankPlaylistRules(), sortBy: 'Released' } }, id)
		} else beginDraft(draft, id)
	}
	const updateRules = (rules: PlaylistRules) => {
		const yearTemplate = template === 'goty' || template === 'playedYear' || template === 'releaseYear'
		const year = template === 'goty' ? rules.gotyYear : template === 'playedYear' ? rules.playedYear : template === 'releaseYear' ? rules.releaseYear : undefined
		const suggestedName =
			!customName.current && yearTemplate && year != null && year >= 1900 && year <= 2100
				? template === 'goty'
					? `GOTY ${year}`
					: t(`gallery.templates.${template}.name`, { year })
				: undefined
		setForm((current) => ({ ...current, rules, name: suggestedName ?? current.name }))
	}
	const exceedsCapacity = !form.isAutomatic && form.maxLength != null && games.length > form.maxLength
	const requiresSagaTerms = template === 'saga' && form.isAutomatic
	const missingEventGames = template === 'event' && !form.isAutomatic && games.length === 0
	const submit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!form.name.trim() || saving || exceedsCapacity || missingEventGames || !event.currentTarget.checkValidity()) return
		const draft = { ...form, name: form.name.trim(), ...(form.isAutomatic ? { rules: rulesFields.current?.getValue() ?? form.rules } : {}) }
		if (requiresSagaTerms && !draft.rules?.nameSearch?.includeTerms.length) {
			setMissingTemplateInput(true)
			return
		}
		setSaving(true)
		setError(false)
		setMissingTemplateInput(false)
		try {
			if (!form.isAutomatic && games.length)
				await onSave(
					draft,
					groupId,
					games.map((game) => game.id)
				)
			else await onSave(draft, groupId)
		} catch (failure) {
			// A conflict on saving a playlist is always its name.
			if (String((failure as Error | undefined)?.message ?? failure).includes('HTTP 409')) {
				setNameTaken(true)
				titleInput.current?.focus()
			} else setError(true)
		} finally {
			setSaving(false)
		}
	}
	if (choosingTemplate)
		return (
			<div ref={chooser}>
				{hasDraft && (
					<>
						<button type='button' className='gdb-text-button gdb-template-back' onClick={() => setChoosingTemplate(false)}>
							<CollectionIcon name='back' />
							{t('gallery.templates.resume')}
						</button>
						<p className='gdb-hint'>{t('gallery.templates.replaceDraft')}</p>
					</>
				)}
				<CollectionTemplatePicker
					scope='playlist'
					onSelect={(id) => beginDraft(playlistFromTemplate(id, t))}
					onCustom={() => beginDraft(emptyDraft())}
					onPlaylistSelect={beginPlaylistTemplate}
				/>
				<button type='button' className='gdb-button gdb-template-cancel' onClick={onClose}>
					{t('common.cancel')}
				</button>
			</div>
		)
	return (
		<>
			<form className='playlist-form gdb-form' onSubmit={submit}>
				{error && (
					<p className='gdb-error' role='alert'>
						{t('gallery.common.saveError')}
					</p>
				)}
				{!initial && !draftCreated && (
					<button
						type='button'
						className='gdb-text-button gdb-template-back'
						disabled={saving}
						onClick={() => {
							const rules = form.isAutomatic ? (rulesFields.current?.getValue() ?? form.rules) : form.rules
							setForm((current) => ({ ...current, rules }))
							setChoosingTemplate(true)
						}}>
						<CollectionIcon name='back' />
						{t('gallery.templates.change')}
					</button>
				)}
				<label>
					{t('playlists.name')}
					<input
						ref={titleInput}
						value={form.name}
						placeholder={template === 'saga' || template === 'event' ? t(`gallery.templates.${template}.example`) : undefined}
						maxLength={150}
						onChange={(event) => {
							customName.current = true
							setNameTaken(false)
							update('name', event.target.value)
						}}
						aria-invalid={nameTaken || undefined}
						aria-describedby={nameTaken ? 'playlist-name-taken' : undefined}
						required
					/>
				</label>
				{nameTaken && (
					<p id='playlist-name-taken' className='gdb-error' role='alert'>
						{t('playlists.nameTaken')}
					</p>
				)}
				<PlaylistFolderField label={t('gallery.rules.folder')} groups={groups} value={groupId} onChange={setGroupId} disabled={saving} />
				<div className='playlist-form__type'>
					<CollectionSegmentedControl
						label={t('gallery.rules.type')}
						value={form.isAutomatic ? 'automatic' : 'manual'}
						disabled={saving || draftCreated}
						options={[
							{ value: 'manual', label: t('gallery.rules.typeManual') },
							{ value: 'automatic', label: t('gallery.rules.typeAutomatic') },
						]}
						onChange={(value) => setForm((current) => ({ ...current, isAutomatic: value === 'automatic' }))}
					/>
					<p className='gdb-hint'>{t(form.isAutomatic ? 'gallery.rules.automaticHelp' : 'gallery.rules.manualHelp')}</p>
				</div>
				{!initial && !form.isAutomatic && (
					<fieldset className='playlist-draft-games'>
						<legend>{t('gallery.playlist.draftGames')}</legend>
						<p className='gdb-hint'>{t(template === 'event' ? 'gallery.templates.event.help' : 'gallery.playlist.draftGamesHelp')}</p>
						{games.length > 0 && (
							<ol>
								{games.map((game) => (
									<li key={game.id}>
										<span>{game.name}</span>
										<button
											type='button'
											className='gdb-icon-button'
											aria-label={t('gallery.playlist.removeDraftGame', { name: game.name })}
											disabled={saving || draftCreated}
											onClick={() => setGames((current) => current.filter((value) => value.id !== game.id))}>
											<CollectionIcon name='close' />
										</button>
									</li>
								))}
							</ol>
						)}
						{exceedsCapacity && (
							<p className='gdb-error' role='alert'>
								{t('gallery.playlist.draftCapacityError')}
							</p>
						)}
						<button
							type='button'
							className='gdb-button'
							disabled={saving || draftCreated || (form.maxLength != null && games.length >= form.maxLength)}
							onClick={() => setPickerOpen(true)}>
							<CollectionIcon name='plus' />
							{t('gallery.playlist.chooseDraftGame')}
						</button>
					</fieldset>
				)}
				{form.isAutomatic && (
					<PlaylistRulesFields
						ref={rulesFields}
						rules={form.rules!}
						maxLength={form.maxLength}
						requireNameTerm={requiresSagaTerms}
						onChange={updateRules}
						knownGames={initial?.items.map((item) => item.game)}
					/>
				)}
				{requiresSagaTerms && missingTemplateInput && (
					<p className='gdb-error' role='alert'>
						{t('gallery.templates.saga.help')}
					</p>
				)}
				<details
					className='gdb-rules-advanced'
					open={moreOpen}
					onToggle={(event) => setMoreOpen(event.currentTarget.open)}
					// The browser cannot point at a field that is folded away.
					onInvalidCapture={() => setMoreOpen(true)}>
					<summary>
						{t('gallery.rules.moreOptions')}
						<CollectionIcon name='down' />
					</summary>
					<div className='playlist-form__more'>
						<label>
							{t('playlists.description')}
							<textarea value={form.description} onChange={(event) => update('description', event.target.value)} rows={3} />
						</label>
						<label>
							{t('playlists.maxLength')}
							<input
								type='number'
								min='1'
								step='1'
								value={form.maxLength ?? ''}
								placeholder={t('playlists.unlimited')}
								onChange={(event) => setForm((current) => ({ ...current, maxLength: event.target.value === '' ? null : Number(event.target.value) }))}
							/>
							<small>{t('playlists.maxLengthHint')}</small>
						</label>
						<label>
							{t('playlists.heroUrl')}
							<input type='url' value={form.heroUrl ?? ''} onChange={(event) => update('heroUrl', event.target.value)} placeholder={t('playlists.urlPlaceholder')} />
						</label>
						<label>
							{t('playlists.coverUrl')}
							<input type='url' value={form.coverUrl ?? ''} onChange={(event) => update('coverUrl', event.target.value)} placeholder={t('playlists.urlPlaceholder')} />
						</label>
						<label>
							{t('playlists.logoUrl')}
							<input type='url' value={form.logoUrl ?? ''} onChange={(event) => update('logoUrl', event.target.value)} placeholder={t('playlists.urlPlaceholder')} />
						</label>
					</div>
				</details>
				<div className='playlist-form__actions'>
					<button type='button' className='gdb-button' disabled={saving} onClick={onClose}>
						{t('common.cancel')}
					</button>
					<button type='submit' className='gdb-button gdb-button--primary' disabled={saving || exceedsCapacity || missingEventGames}>
						{saving ? t('common.saving') : t('gallery.rules.savePlaylist')}
						<CollectionIcon name='check' />
					</button>
				</div>
			</form>
			{/* Outside the form: its own filters are a form too. */}
			{pickerOpen && (
				<GameChooserSheet
					title={t('gallery.playlist.chooseDraftGame')}
					presentIds={new Set(games.map((game) => game.id))}
					room={form.maxLength != null ? form.maxLength - games.length : undefined}
					onClose={() => setPickerOpen(false)}
					onAdd={async (chosen) => {
						setGames((current) => [...current, ...chosen.filter((game) => !current.some((value) => value.id === game.id)).map(({ id, name }) => ({ id, name }))])
						setPickerOpen(false)
						return true
					}}
				/>
			)}
		</>
	)
}
