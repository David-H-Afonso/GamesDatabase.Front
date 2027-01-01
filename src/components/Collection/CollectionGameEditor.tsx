import { useEffect, useRef, useState, type FormEvent, type HTMLInputTypeAttribute, type InputHTMLAttributes, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game, GameUpdateDto, ManualCompletion } from '@/models/api/Game'
import { useAppSelector } from '@/store/hooks'
import { gameEditorDraft, gameEditorPatch, invalidGameEditorFields, type GameEditorDraft } from '@/utils/gameEditor'
import { gameResearchLink } from '@/utils/gameResearchLinks'
import { CollectionSheet } from './CollectionSheet'
import { DiscardDialog, LeaveGuard } from '@/components/elements/DiscardChanges/DiscardChanges'
import { EditableMultiSelect } from '@/components/elements/EditableMultiSelect/EditableMultiSelect'
import { CollectionIcon } from './CollectionIcon'
import { GameResearchLink } from './GameResearchLink'
import { SteamDbRating } from './SteamDbRating'
import { GameArtworkPreview } from './GameArtworkPreview'
import { GameArtworkAlternativeSearch } from './GameArtworkAlternativeSearch'
import { useSteamArtworkDraft } from '@/hooks/useSteamArtworkDraft'
import type { GameArtworkRole } from '@/models/api/SteamArtwork'
import type { MetadataArtworkOption } from '@/models/api/GameMetadata'
import { SavingNotice } from '@/components/elements/SavingNotice/SavingNotice'
import { saveErrorKey } from '@/components/elements/SaveFailure/saveErrorKey'

export type GameEditorSection = 'personal' | 'game' | 'media' | 'studio'
const sections: GameEditorSection[] = ['personal', 'game', 'media', 'studio']
export const CollectionGameEditor = ({
	game,
	initialSection = 'personal',
	initialField,
	onClose,
	onSave,
}: {
	game: Game
	initialSection?: GameEditorSection
	initialField?: keyof GameEditorDraft
	onClose: () => void
	onSave: (patch: GameUpdateDto) => Promise<void>
}) => {
	const { t } = useTranslation(),
		base = useRef(game)
	const [draft, setDraft] = useState(() => gameEditorDraft(game))
	const [saving, setSaving] = useState(false),
		[failure, setFailure] = useState<{ error: unknown } | null>(null),
		[invalid, setInvalid] = useState<Array<keyof GameEditorDraft>>([])
	const [steamIdLocked, setSteamIdLocked] = useState(game.steamAppId != null)
	const [artworkRevision, setArtworkRevision] = useState<Record<GameArtworkRole, number>>({ logo: 0, hero: 0, cover: 0 })
	const [artworkSearchRole, setArtworkSearchRole] = useState<GameArtworkRole | null>(null)
	const [selectedArtworkOptions, setSelectedArtworkOptions] = useState<Partial<Record<GameArtworkRole, MetadataArtworkOption>>>({})
	const alternativeTriggers = useRef<Record<GameArtworkRole, HTMLButtonElement | null>>({ logo: null, hero: null, cover: null })
	const returnFocusRole = useRef<GameArtworkRole | null>(null)
	const artwork = useSteamArtworkDraft(draft, (role, url) => {
		setDraft((current) => ({ ...current, [role]: url }))
		setSelectedArtworkOptions((current) => ({ ...current, [role]: undefined }))
		setArtworkRevision((current) => ({ ...current, [role]: current[role] + 1 }))
	})
	const validAppId = Number.isSafeInteger(Number(draft.steamAppId)) && Number(draft.steamAppId) > 0 && Number(draft.steamAppId) <= 2147483647
	const form = useRef<HTMLFormElement>(null),
		pendingFocus = useRef(initialField)
	const scrollToSection = (value: GameEditorSection) => {
		document.getElementById(`gdb-editor-section-${game.id}-${value}`)?.scrollIntoView?.({ block: 'start', behavior: 'auto' })
	}
	const [confirmClose, setConfirmClose] = useState(false)
	const dirty = Object.keys(gameEditorPatch(base.current, draft)).length > 0
	const requestClose = () => {
		if (saving) return
		if (dirty) setConfirmClose(true)
		else onClose()
	}
	const [currentSection, setCurrentSection] = useState<GameEditorSection>(initialSection)
	useEffect(() => {
		const dialog = form.current?.closest('dialog')
		if (!dialog) return
		const track = () => {
			const line = (dialog.querySelector('.gdb-editor-tabs')?.getBoundingClientRect().bottom ?? 0) + 24
			const reached = sections.filter((value) => (document.getElementById(`gdb-editor-section-${game.id}-${value}`)?.getBoundingClientRect().top ?? Infinity) <= line)
			// The last sections are too short to reach the top: the end of the sheet selects the last one.
			const atEnd = dialog.scrollTop > 0 && dialog.scrollTop + dialog.clientHeight >= dialog.scrollHeight - 2
			setCurrentSection(dialog.scrollTop === 0 ? sections[0] : atEnd ? sections[sections.length - 1] : (reached[reached.length - 1] ?? sections[0]))
		}
		dialog.addEventListener('scroll', track, { passive: true })
		return () => dialog.removeEventListener('scroll', track)
	}, [game.id])
	const statuses = useAppSelector((state) => (state.gameStatus.statuses.length ? state.gameStatus.statuses : state.gameStatus.activeStatuses))
	const platforms = useAppSelector((state) => (state.gamePlatform.platforms.length ? state.gamePlatform.platforms : state.gamePlatform.activePlatforms))
	const played = useAppSelector((state) => state.gamePlayedStatus.playedStatuses),
		people = useAppSelector((state) => state.gamePlayWith.playWithOptions)
	const scoreProvider = useAppSelector((state) => state.auth.user?.scoreProvider)
	const researchGame = {
		name: draft.name,
		criticProvider: draft.criticProvider,
		platformName:
			platforms.find((value) => String(value.id) === draft.platformId)?.name ??
			(draft.platformId === String(base.current.platformId ?? '') ? base.current.platformName : undefined),
		steamAppId: draft.steamAppId ? Number(draft.steamAppId) : undefined,
	}
	const fieldHeading = (key: keyof GameEditorDraft, label: string) => (
		<div className='gdb-editor-field-heading'>
			<label htmlFor={`gdb-editor-field-${game.id}-${key}`}>{label}</label>
			<GameResearchLink fieldLabel={label} link={gameResearchLink(key, researchGame, scoreProvider)} />
		</div>
	)
	useEffect(() => {
		const field = pendingFocus.current && form.current?.elements.namedItem(pendingFocus.current)
		if (field instanceof HTMLElement) {
			field.focus()
			pendingFocus.current = undefined
		}
	}, [invalid])
	useEffect(() => {
		if (!initialField && initialSection !== 'personal') {
			const frame = requestAnimationFrame(() => scrollToSection(initialSection))
			return () => cancelAnimationFrame(frame)
		}
		// Initial navigation is only needed when the editor opens.
	}, [])
	useEffect(() => {
		if (!artworkSearchRole && returnFocusRole.current) {
			alternativeTriggers.current[returnFocusRole.current]?.focus({ preventScroll: true })
			returnFocusRole.current = null
		}
	}, [artworkSearchRole])
	const update = <K extends keyof GameEditorDraft>(key: K, value: GameEditorDraft[K]) => {
		setDraft((current) => ({ ...current, [key]: value }))
		if (key === 'logo' || key === 'hero' || key === 'cover') setSelectedArtworkOptions((current) => ({ ...current, [key]: undefined }))
		setInvalid((current) => current.filter((field) => field !== key))
	}
	const submit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		event.stopPropagation()
		if (saving || artwork.loading) return
		const fields = invalidGameEditorFields(base.current, draft)
		if (fields.length) {
			pendingFocus.current = fields[0]
			setInvalid(fields)
			return
		}
		if (!event.currentTarget.reportValidity()) return
		setSaving(true)
		setFailure(null)
		try {
			const patch = gameEditorPatch(base.current, draft)
			const artworkChoiceTokens = Object.fromEntries(
				(['logo', 'hero', 'cover'] as const)
					.filter(
						(role) => Object.prototype.hasOwnProperty.call(patch, role) && selectedArtworkOptions[role]?.selectionToken && draft[role] === selectedArtworkOptions[role]?.value
					)
					.map((role) => [role, selectedArtworkOptions[role]!.selectionToken!])
			)
			const payload = Object.keys(artworkChoiceTokens).length ? { ...patch, artworkChoiceTokens } : patch
			if (Object.keys(patch).length) await onSave(payload)
			onClose()
		} catch (error) {
			setFailure({ error })
		} finally {
			setSaving(false)
		}
	}
	const input = (
		key: keyof GameEditorDraft,
		label: string,
		type: HTMLInputTypeAttribute = 'text',
		options: Pick<InputHTMLAttributes<HTMLInputElement>, 'min' | 'max' | 'maxLength' | 'step' | 'required' | 'pattern' | 'readOnly' | 'disabled'> = {},
		action?: ReactNode
	) => {
		const control = (
			<input
				id={`gdb-editor-field-${game.id}-${key}`}
				name={key}
				aria-label={label}
				type={type}
				value={String(draft[key])}
				aria-invalid={invalid.includes(key) || undefined}
				onChange={(event) => {
					if (!options.readOnly && !options.disabled) update(key, event.target.value as never)
				}}
				{...options}
			/>
		)
		return (
			<div className='gdb-editor-field'>
				{fieldHeading(key, label)}
				{action ? (
					<div className='gdb-editor-input-action'>
						{control}
						{action}
					</div>
				) : (
					control
				)}
			</div>
		)
	}
	const artworkField = (role: GameArtworkRole) => {
		const label = t(`game.details.field${role[0].toUpperCase()}${role.slice(1)}`)
		return (
			<div className='gdb-editor-artwork-field' key={role} aria-busy={artwork.loading === role}>
				{input(role, label, 'text', { disabled: Boolean(artwork.loading) || artworkSearchRole === role })}
				{artworkSearchRole === role ? (
					<GameArtworkAlternativeSearch
						game={base.current}
						role={role}
						currentValue={base.current[role] ?? ''}
						selectedAssetId={selectedArtworkOptions[role]?.assetId}
						selectedLabel='metadata.artworkSelectedInDraft'
						onUse={(option) => {
							setDraft((current) => ({ ...current, [role]: option.value }))
							setSelectedArtworkOptions((current) => ({ ...current, [role]: option }))
							setArtworkRevision((current) => ({ ...current, [role]: current[role] + 1 }))
						}}
						onDismiss={(option) => {
							if (selectedArtworkOptions[role]?.assetId !== option.assetId) return
							setDraft((current) => ({ ...current, [role]: base.current[role] ?? '' }))
							setSelectedArtworkOptions((current) => ({ ...current, [role]: undefined }))
							setArtworkRevision((current) => ({ ...current, [role]: current[role] + 1 }))
						}}
						onReturn={() => {
							returnFocusRole.current = role
							setArtworkSearchRole(null)
						}}
					/>
				) : (
					<>
						<div className='gdb-editor-artwork-result'>
							<GameArtworkPreview
								key={`${role}:${draft[role]}:${artworkRevision[role]}`}
								role={role}
								value={draft[role]}
								label={label}
								name={draft.name}
								showDimensions
								loading='lazy'
							/>
							<div className='gdb-editor-artwork-actions'>
								<button
									type='button'
									className='gdb-text-button'
									disabled={!validAppId || (artwork.loading !== null && artwork.loading !== role)}
									aria-disabled={artwork.loading === role || undefined}
									onClick={() => {
										void artwork.refresh(role)
									}}
									aria-label={t(`game.details.refreshSteam${role[0].toUpperCase()}${role.slice(1)}`)}>
									<CollectionIcon name='refresh' />
									{artwork.loading === role ? t('gallery.detail.checkingArtwork') : t(`game.details.refreshSteam${role[0].toUpperCase()}${role.slice(1)}`)}
								</button>
								<button
									type='button'
									className='gdb-text-button'
									ref={(element) => {
										alternativeTriggers.current[role] = element
									}}
									disabled={Boolean(artwork.loading) || artworkSearchRole !== null}
									onClick={() => setArtworkSearchRole(role)}>
									{t('metadata.searchArtworkAlternatives')}
								</button>
								{artwork.failed === role && (
									<p className='gdb-error' role='alert'>
										{t('gallery.detail.artworkFailed', { role: label })}
									</p>
								)}
							</div>
						</div>
					</>
				)}
				{artworkSearchRole !== role && role === 'hero' && artwork.heroOptions.length > 0 && (
					<fieldset className='gdb-editor-hero-options'>
						<legend>{t('gallery.detail.steamHeroOptions')}</legend>
						<p className='gdb-hint' role='status'>
							{t('gallery.detail.steamHeroOptionsHelp')}
						</p>
						<div className='gdb-editor-hero-options__grid'>
							{artwork.heroOptions.map((option) => {
								const design = t(`gallery.detail.steamHeroStyles.${option.kind}`)
								const selected = draft.hero === option.url
								return (
									<div className='gdb-editor-hero-option' key={option.kind}>
										<GameArtworkPreview role='hero' value={option.url} label={design} name={draft.name} caption={design} showDimensions />
										<button
											type='button'
											className={`gdb-button${selected ? ' gdb-button--primary' : ''}`}
											aria-pressed={selected}
											aria-disabled={Boolean(artwork.loading) || undefined}
											onClick={() => {
												void artwork.chooseHero(option.url)
											}}>
											{t('gallery.detail.steamHeroUse', { design })}
											{selected && <CollectionIcon name='check' />}
										</button>
									</div>
								)
							})}
						</div>
					</fieldset>
				)}
			</div>
		)
	}
	const catalog = (key: 'platformId' | 'playedStatusId', label: string, values: Array<{ id: number; name: string }>) => (
		<div className='gdb-editor-field'>
			{fieldHeading(key, label)}
			<select id={`gdb-editor-field-${game.id}-${key}`} name={key} aria-label={label} value={draft[key]} onChange={(event) => update(key, event.target.value)}>
				<option value=''>—</option>
				{draft[key] && !values.some((value) => String(value.id) === draft[key]) && (
					<option value={draft[key]}>{key === 'platformId' ? base.current.platformName : base.current.playedStatusName}</option>
				)}
				{values.map((value) => (
					<option key={value.id} value={value.id}>
						{value.name}
					</option>
				))}
			</select>
		</div>
	)
	const labelFor = (value: GameEditorSection) =>
		t(value === 'personal' ? 'gallery.detail.personal' : value === 'game' ? 'gallery.detail.game' : value === 'media' ? 'gallery.detail.images' : 'gallery.detail.studio')
	return (
		<>
			<CollectionSheet
				open
				onClose={requestClose}
				holdEscape={dirty}
				title={t('gallery.detail.edit')}
				subtitle={base.current.name}
				className='gdb-game-editor'
				footer={
					<>
						<button type='button' className='gdb-button' disabled={saving} onClick={requestClose}>
							{t('gallery.common.cancel')}
						</button>
						<button type='submit' form={`gdb-game-editor-${game.id}`} className='gdb-button gdb-button--primary' disabled={saving || Boolean(artwork.loading)}>
							{t('gallery.detail.save')}
							<CollectionIcon name='check' />
						</button>
					</>
				}>
				{saving && <SavingNotice />}
				<nav className='gdb-editor-tabs' aria-label={t('gallery.detail.chooseSection')}>
					{sections.map((value) => (
						<button
							key={value}
							type='button'
							aria-controls={`gdb-editor-section-${game.id}-${value}`}
							aria-current={currentSection === value ? 'location' : undefined}
							onClick={() => scrollToSection(value)}>
							{labelFor(value)}
						</button>
					))}
				</nav>
				<form
					ref={form}
					id={`gdb-game-editor-${game.id}`}
					className='gdb-form gdb-editor-form'
					noValidate
					onSubmit={(event) => {
						void submit(event)
					}}>
					{invalid.length > 0 && (
						<p className='gdb-error' role='alert'>
							{t('gallery.detail.validation')}
						</p>
					)}
					{failure && (
						<p className='gdb-error' role='alert'>
							{t(saveErrorKey(failure.error))}
						</p>
					)}
					<fieldset disabled={saving} className='gdb-editor-panel' id={`gdb-editor-section-${game.id}-personal`}>
						<legend>{labelFor('personal')}</legend>
						<div className='gdb-form-grid'>
							<label>
								{t('game.details.fieldStatus')}
								<select
									name='statusId'
									aria-label={t('game.details.fieldStatus')}
									value={draft.statusId}
									onChange={(event) => update('statusId', Number(event.target.value))}
									required>
									{!statuses.some((value) => value.id === draft.statusId) && <option value={draft.statusId}>{base.current.statusName}</option>}
									{statuses.map((value) => (
										<option key={value.id} value={value.id}>
											{value.name}
										</option>
									))}
								</select>
							</label>
							{catalog('playedStatusId', t('game.details.fieldPlayed'), played)}
							{input('started', t('gallery.detail.startDate'), 'date')}
							{input('finished', t('gallery.detail.finishDate'), 'date')}
							{input('grade', t('gallery.detail.grade'), 'number', { min: 0, max: 100, step: 1 })}
							{people.length > 0 && (
								<EditableMultiSelect
									label={t('gallery.detail.people')}
									options={people}
									values={draft.playWithIds}
									fallbackNames={game.playWithNames}
									onChange={(ids) => update('playWithIds', ids)}
								/>
							)}
						</div>
						<label>
							{t('gallery.detail.notes')}
							<textarea name='comment' aria-label={t('gallery.detail.notes')} rows={5} value={draft.comment} onChange={(event) => update('comment', event.target.value)} />
						</label>
						<div className='gdb-form-grid'>
							{base.current.manualCompletion == null ? (
								<label className='gdb-check-label'>
									<input
										name='isManuallyCompleted'
										type='checkbox'
										checked={draft.manualCompletion !== 'none'}
										onChange={(event) => update('manualCompletion', event.target.checked ? (draft.steamAppId ? 'completed' : 'full') : 'none')}
									/>
									{t('gallery.detail.manualCompleted')}
								</label>
							) : (
								<label>
									{t('gallery.detail.manualCompleted')}
									<select
										name='manualCompletion'
										value={draft.manualCompletion}
										aria-describedby={`manual-completion-help-${game.id}`}
										onChange={(event) => update('manualCompletion', event.target.value as ManualCompletion)}>
										<option value='none'>{t('gallery.detail.manualCompletionNone')}</option>
										<option value='completed'>{t('gallery.detail.manualCompletionCompleted')}</option>
										<option value='full'>{t('gallery.detail.manualCompletionFull')}</option>
									</select>
									<small id={`manual-completion-help-${game.id}`} className='gdb-hint'>
										{t('gallery.detail.manualCompletionHelp')}
									</small>
								</label>
							)}
							<label className='gdb-check-label gdb-star-toggle'>
								<input name='favorite' type='checkbox' checked={draft.favorite} onChange={(event) => update('favorite', event.target.checked)} />
								{t('home.filters.favorite')}
								<CollectionIcon name='star' />
							</label>
						</div>
						<fieldset className='gdb-editor-manual'>
							<legend>{t('gallery.detail.manualTime')}</legend>
							<div className='gdb-form-grid'>
								{input('manualHours', t('gallery.detail.hours'), 'number', { min: 0, max: 10000, step: 1 })}
								{input('manualMinutes', t('gallery.detail.minutes'), 'number', { min: 0, max: 59, step: 1 })}
							</div>
							<p className='gdb-hint'>{t('gallery.detail.manualTimeHelp')}</p>
							<label className='gdb-check-label'>
								<input
									name='manualPlaytimeIsAdditive'
									type='checkbox'
									checked={draft.manualPlaytimeIsAdditive}
									onChange={(event) => update('manualPlaytimeIsAdditive', event.target.checked)}
								/>
								{t('gallery.detail.addManualToSteam')}
							</label>
						</fieldset>
					</fieldset>
					<fieldset disabled={saving} className='gdb-editor-panel' id={`gdb-editor-section-${game.id}-game`}>
						<legend>{labelFor('game')}</legend>
						{input('name', t('gallery.create.titleLabel'), 'text', { required: true, pattern: '.*\\S.*' })}
						<div className='gdb-form-grid'>
							{input('released', t('game.details.fieldReleased'), 'date')}
							{input('critic', t('gallery.detail.critic'), 'number', { min: 0, max: 100, step: 1 })}
							<label>
								{t('game.details.fieldCriticLogo')}
								<select name='criticProvider' value={draft.criticProvider} onChange={(event) => update('criticProvider', event.target.value)}>
									<option value=''>{t('game.details.criticDefault')}</option>
									{draft.criticProvider && !['Metacritic', 'OpenCritic', 'SteamDB'].includes(draft.criticProvider) && (
										<option value={draft.criticProvider}>{draft.criticProvider}</option>
									)}
									{['Metacritic', 'OpenCritic', 'SteamDB'].map((value) => (
										<option key={value}>{value}</option>
									))}
								</select>
							</label>
							{validAppId && (
								<SteamDbRating appId={Number(draft.steamAppId)} onRating={(rating) => setDraft((current) => ({ ...current, critic: String(rating), criticProvider: 'SteamDB' }))} />
							)}
							{input('story', t('gallery.detail.story'), 'number', { min: 0, step: 1 })}
							{input('completion', t('gallery.detail.completionist'), 'number', { min: 0, step: 1 })}
							<div className='gdb-editor-readonly'>
								<span>{t('gallery.detail.score')}</span>
								<strong>{base.current.score ?? '—'}</strong>
							</div>
							{catalog('platformId', t('game.details.fieldPlatform'), platforms)}
						</div>
						<p className='gdb-hint'>
							{t('gallery.detail.scoreHelp')} {t('gallery.detail.notProgress')}
						</p>
					</fieldset>
					<fieldset disabled={saving} className='gdb-editor-panel' id={`gdb-editor-section-${game.id}-media`}>
						<legend>{labelFor('media')}</legend>
						<p className='gdb-hint'>{t('gallery.detail.artworkDraftHelp')}</p>
						{(['logo', 'hero', 'cover'] as const).map(artworkField)}
						<div className='gdb-form-grid'>
							<label>
								{t('game.details.fieldCheaper')}
								<select name='isCheaperByKey' value={draft.isCheaperByKey} onChange={(event) => update('isCheaperByKey', event.target.value)}>
									<option value=''>—</option>
									<option value='true'>{t('game.details.cheaperKey')}</option>
									<option value='false'>{t('game.details.cheaperStore')}</option>
								</select>
							</label>
							{input('keyStoreUrl', t('game.details.fieldKeyUrl'))}
							{input(
								'steamAppId',
								t('game.details.fieldSteamAppId'),
								'number',
								{ min: 1, max: 2147483647, step: 1, readOnly: steamIdLocked || Boolean(artwork.loading) },
								<button
									type='button'
									className='gdb-icon-button'
									disabled={Boolean(artwork.loading)}
									aria-label={t(steamIdLocked ? 'game.details.unlockSteamId' : 'game.details.lockSteamId')}
									title={t(steamIdLocked ? 'game.details.unlockSteamId' : 'game.details.lockSteamId')}
									aria-pressed={!steamIdLocked}
									aria-controls={`gdb-editor-field-${game.id}-steamAppId`}
									onClick={() => setSteamIdLocked((current) => !current)}>
									<CollectionIcon name={steamIdLocked ? 'lock' : 'unlock'} />
								</button>
							)}
						</div>
						<p className='gdb-hint'>{t('gallery.detail.artworkHelp')}</p>
					</fieldset>
					<fieldset disabled={saving} className='gdb-editor-panel' id={`gdb-editor-section-${game.id}-studio`}>
						<legend>{labelFor('studio')}</legend>
						{input('developer', t('gallery.detail.studio'), 'text', { maxLength: 150 })}
						<p className='gdb-hint'>{t('gallery.detail.developerHelp')}</p>
					</fieldset>
				</form>
			</CollectionSheet>
			<LeaveGuard when={dirty} />
			<DiscardDialog isOpen={confirmClose} onKeep={() => setConfirmClose(false)} onDiscard={onClose} />
		</>
	)
}
