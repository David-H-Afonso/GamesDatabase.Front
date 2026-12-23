import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game } from '@/models/api/Game'
import type {
	MetadataArtworkOption,
	MetadataArtworkProvider,
	MetadataArtworkRole,
	MetadataCandidate,
	MetadataField,
	MetadataIdentity,
	MetadataPreview,
} from '@/models/api/GameMetadata'
import { applyGameMetadata, previewGameMetadata } from '@/services/GamesService/GameMetadataService'
import { metadataCriticUrl, metadataSourceUrl } from '@/utils/gameMetadataLinks'
import { confirmedMetadataReceipt } from '@/utils/gameMetadataReceipts'
import { invalidateCollection } from '@/services/CollectionService/collectionEvents'
import { formatCollectionDate, formatCollectionNumber } from '@/utils/collectionFormatting'
import { CollectionSheet } from './CollectionSheet'
import { CollectionIcon } from './CollectionIcon'
import { GameArtworkPreview } from './GameArtworkPreview'
import { GameArtworkAlternatives } from './GameArtworkAlternatives'
import './GameMetadataSheet.scss'
import { applyMetadataJobReview } from '@/services/GamesService/MetadataAutofillJobService'

const isArtworkField = (field: MetadataField): field is 'logo' | 'hero' | 'cover' => field === 'logo' || field === 'hero' || field === 'cover'
const validSteamAppId = (value: number | null | undefined): value is number => Number.isSafeInteger(value) && Number(value) > 0 && Number(value) <= 2147483647
const legacyReviewLifetimeSeconds = 600
type SingleArtworkProvider = Exclude<MetadataArtworkProvider, 'all'>
const sameSuggestion = (previous: MetadataCandidate, fresh: MetadataCandidate) =>
	previous.field === fresh.field &&
	previous.current === fresh.current &&
	previous.value === fresh.value &&
	previous.source === fresh.source &&
	previous.url === fresh.url &&
	(previous.sourceHours ?? null) === (fresh.sourceHours ?? null) &&
	(previous.currentCriticProvider ?? null) === (fresh.currentCriticProvider ?? null) &&
	(previous.criticProvider ?? null) === (fresh.criticProvider ?? null) &&
	(previous.criticUrl ?? null) === (fresh.criticUrl ?? null) &&
	(previous.criticScope ?? null) === (fresh.criticScope ?? null)

interface JobReview {
	jobId: string
	overwrite: boolean
	position: number
	total: number
	previous?: () => void
	next?: () => void
}
export const GameMetadataSheet = ({ game, onClose, jobReview }: { game: Game; onClose: () => void; jobReview?: JobReview }) => {
	const { t, i18n } = useTranslation()
	const [overwrite, setOverwrite] = useState(jobReview?.overwrite ?? false),
		[artwork, setArtwork] = useState(true),
		[preview, setPreview] = useState<MetadataPreview | null>(null),
		[selected, setSelected] = useState<MetadataField[]>([])
	const [artworkRoles, setArtworkRoles] = useState<Record<MetadataArtworkRole, boolean>>({ logo: true, hero: true, cover: true })
	const [selectedArtworkAssets, setSelectedArtworkAssets] = useState<Partial<Record<MetadataArtworkRole, string>>>({})
	const [artworkProvider, setArtworkProvider] = useState<MetadataArtworkProvider>(() => (validSteamAppId(game.steamAppId) ? 'steam' : 'steamgriddb'))
	const [artworkAppId, setArtworkAppId] = useState<number | null>(() => (validSteamAppId(game.steamAppId) ? game.steamAppId : null))
	const [multipleSources, setMultipleSources] = useState<SingleArtworkProvider[] | null>(null)
	const [wordmarks, setWordmarks] = useState(false)
	const [durations, setDurations] = useState(true)
	const [critic, setCritic] = useState(true)
	const [busy, setBusy] = useState(false),
		[error, setError] = useState<'lookup' | 'save' | 'conflict' | null>(null)
	const [reviewDeadline, setReviewDeadline] = useState<number | null>(null)
	const [expiredToken, setExpiredToken] = useState<string | null>(null)
	const [reviewRefreshed, setReviewRefreshed] = useState(false)
	const reviewToken = preview?.token
	const expired = Boolean(reviewToken && reviewToken === expiredToken)
	const request = useRef<AbortController | null>(null),
		submitting = useRef(false)
	const phase = useRef<'lookup' | 'save' | null>(null)
	const identities = useRef<Pick<MetadataIdentity, 'steamAppId' | 'wikidataId' | 'dekuDealsSlug' | 'launchBoxId' | 'steamGridDbId'>>({})
	const preserveSelection = useRef<MetadataCandidate[] | null>(null)
	const artworkSourceSelect = useRef<HTMLSelectElement>(null)
	const sourceOptions = (
		[
			{ id: 'steam', label: t('metadata.artworkSteamShort') },
			{ id: 'steamgriddb', label: t('metadata.artworkSteamGridDbShort') },
			{ id: 'launchbox', label: t('metadata.artworkLaunchBox') },
			{ id: 'official', label: t('metadata.artworkOfficialShort') },
		] satisfies { id: SingleArtworkProvider; label: string }[]
	).filter((option) => option.id !== 'steam' || artworkAppId !== null)
	const availableSources = sourceOptions.map((option) => option.id)
	const chosenSources = availableSources.filter((provider) => multipleSources?.includes(provider) ?? true)
	const activeSources = chosenSources.length ? chosenSources : availableSources
	const canIncludeWordmarks = artworkProvider === 'steamgriddb' || (artworkProvider === 'all' && activeSources.includes('steamgriddb'))
	useEffect(() => () => request.current?.abort(), [])
	useEffect(() => {
		if (!reviewToken || reviewDeadline === null) return
		const timer = window.setTimeout(() => setExpiredToken(reviewToken), Math.max(0, reviewDeadline - Date.now()))
		return () => window.clearTimeout(timer)
	}, [reviewDeadline, reviewToken])
	const lookup = async (identity?: MetadataIdentity, keepSelection = false) => {
		if (submitting.current) return
		const previousArtworkSelections = selectedArtworkAssets
		const previouslySelected =
			preserveSelection.current ?? ((keepSelection || reviewRefreshed) && preview ? preview.fields.filter((candidate) => selected.includes(candidate.field)) : null)
		preserveSelection.current = null
		const selectedArtworkProvider =
			artworkProvider === 'all'
				? 'all'
				: identity?.source === 'steamgriddb'
					? 'steamgriddb'
					: identity?.source === 'launchbox'
						? 'launchbox'
						: identity?.source === 'nintendo'
							? 'official'
							: artworkProvider
		if (selectedArtworkProvider !== artworkProvider) setArtworkProvider(selectedArtworkProvider)
		if (identity?.source === 'steam' && identity.steamAppId) {
			identities.current = { steamAppId: identity.steamAppId }
			setArtworkAppId(identity.steamAppId)
		} else if (identity?.wikidataId) {
			const steamAppId = game.steamAppId ?? identity.steamAppId
			identities.current = { ...(steamAppId ? { steamAppId } : {}), wikidataId: identity.wikidataId }
			setArtworkAppId(validSteamAppId(steamAppId) ? steamAppId : null)
		} else if (identity?.dekuDealsSlug)
			identities.current = { ...(identities.current.steamAppId ? { steamAppId: identities.current.steamAppId } : {}), dekuDealsSlug: identity.dekuDealsSlug }
		else if (identity?.launchBoxId)
			identities.current = { ...identities.current, launchBoxId: identity.launchBoxId, steamGridDbId: artworkProvider === 'all' ? identities.current.steamGridDbId : undefined }
		else if (identity?.steamGridDbId)
			identities.current = { ...identities.current, launchBoxId: artworkProvider === 'all' ? identities.current.launchBoxId : undefined, steamGridDbId: identity.steamGridDbId }
		submitting.current = true
		phase.current = 'lookup'
		const controller = new AbortController()
		request.current?.abort()
		request.current = controller
		setBusy(true)
		setError(null)
		try {
			const selectedRoles = (['logo', 'hero', 'cover'] as const).filter((role) => artworkRoles[role])
			const includeArtwork = artwork && selectedRoles.length > 0
			const result = await previewGameMetadata(
				game.id,
				{
					overwrite,
					includeArtwork,
					includeDurations: durations,
					includeCritic: critic,
					reviewVersion: 2,
					...(jobReview ? { bestMatch: true } : {}),
					...(includeArtwork ? { artworkProvider: selectedArtworkProvider } : {}),
					...(includeArtwork && selectedArtworkProvider === 'all' ? { artworkProviders: activeSources } : {}),
					...(includeArtwork &&
					selectedRoles.includes('logo') &&
					canIncludeWordmarks &&
					wordmarks &&
					(selectedArtworkProvider === 'all' || selectedArtworkProvider === 'steamgriddb')
						? { includeArtworkWordmarks: true }
						: {}),
					...(includeArtwork && selectedRoles.length < 3 ? { artworkRoles: selectedRoles } : {}),
					...identities.current,
				},
				controller.signal
			)
			if (!controller.signal.aborted) {
				setPreview(result)
				const restoredArtworkSelections = Object.fromEntries(
					Object.entries(previousArtworkSelections).filter(
						([role, assetId]) => assetId && result.artworkOptions?.[role as MetadataArtworkRole]?.some((option) => option.assetId === assetId)
					)
				) as Partial<Record<MetadataArtworkRole, string>>
				setSelectedArtworkAssets(restoredArtworkSelections)
				setSelected(
					result.fields
						.filter((candidate) => {
							const previous = previouslySelected?.find((item) => sameSuggestion(item, candidate))
							if (previouslySelected)
								return (
									Boolean(previous) &&
									(!isArtworkField(candidate.field) || !result.artworkOptions?.[candidate.field]?.length || Boolean(restoredArtworkSelections[candidate.field]))
								)
							return !isArtworkField(candidate.field) || !result.artworkOptions?.[candidate.field]?.length
						})
						.map((candidate) => candidate.field)
				)
				setReviewDeadline(result.token ? Date.now() + (result.reviewExpiresInSeconds ?? legacyReviewLifetimeSeconds) * 1000 : null)
				setExpiredToken(null)
				setReviewRefreshed(previouslySelected !== null)
			}
		} catch {
			if (!controller.signal.aborted) setError('lookup')
		} finally {
			if (request.current === controller) {
				submitting.current = false
				phase.current = null
				setBusy(false)
			}
		}
	}
	const returnToSettings = () => {
		if (preview) {
			const keep = preview.fields.filter((candidate) => !isArtworkField(candidate.field) && selected.includes(candidate.field))
			preserveSelection.current = preview.fields.length ? keep : null
			setSelected(keep.map((candidate) => candidate.field))
		}
		request.current?.abort()
		setPreview(null)
		setSelectedArtworkAssets({})
		setReviewDeadline(null)
		setExpiredToken(null)
		setReviewRefreshed(false)
		setError(null)
	}
	const changeArtworkProvider = (provider: MetadataArtworkProvider) => {
		if (provider === artworkProvider) return
		setArtworkProvider(provider)
		identities.current = { ...identities.current, launchBoxId: undefined, steamGridDbId: undefined }
		if (preview) returnToSettings()
	}
	const toggleArtworkSource = (provider: SingleArtworkProvider) =>
		setMultipleSources(activeSources.includes(provider) ? activeSources.filter((item) => item !== provider) : [...activeSources, provider])
	const save = async () => {
		if (submitting.current || !preview?.token || !selected.length) return
		if (expired || (reviewDeadline !== null && reviewDeadline <= Date.now())) {
			setExpiredToken(preview.token)
			return
		}
		submitting.current = true
		phase.current = 'save'
		const controller = new AbortController()
		request.current = controller
		setBusy(true)
		setError(null)
		try {
			const artworkChoices = Object.fromEntries(
				Object.entries(selectedArtworkAssets).filter(([field, assetId]) => selected.includes(field as MetadataArtworkRole) && assetId)
			) as Partial<Record<MetadataArtworkRole, string>>
			const receipt = jobReview
				? await applyMetadataJobReview(jobReview.jobId, game.id, preview.token, selected, controller.signal, artworkChoices)
				: Object.keys(artworkChoices).length
					? await applyGameMetadata(game.id, preview.token, selected, controller.signal, artworkChoices)
					: await applyGameMetadata(game.id, preview.token, selected, controller.signal)
			const receiptFields = preview.fields
				.filter((candidate) => selected.includes(candidate.field))
				.map((candidate) => {
					if (!isArtworkField(candidate.field)) return candidate
					const selectedAssetId = artworkChoices[candidate.field]
					if (!selectedAssetId) return candidate
					const option = preview.artworkOptions?.[candidate.field]?.find((item) => item.assetId === selectedAssetId)
					return option ? { ...candidate, value: option.value, source: option.source, url: option.url } : candidate
				})
			if (!confirmedMetadataReceipt(receipt, game.id, receiptFields)) throw new Error('Invalid metadata save receipt')
			if (!controller.signal.aborted) {
				invalidateCollection()
				onClose()
			}
		} catch (reason) {
			if (!controller.signal.aborted) {
				const failure = reason as { status?: number; code?: string } | null | undefined
				if (failure?.code === 'metadataReviewExpired') setExpiredToken(preview.token)
				else setError(failure?.status === 409 ? 'conflict' : 'save')
			}
		} finally {
			if (request.current === controller) {
				submitting.current = false
				phase.current = null
				setBusy(false)
			}
		}
	}
	const cancel = () => {
		if (phase.current !== 'save') {
			request.current?.abort()
			onClose()
		}
	}
	const value = (item: string | number | null, field: MetadataField) =>
		item == null || item === ''
			? t('metadata.empty')
			: field === 'released' && typeof item === 'string'
				? formatCollectionDate(item, i18n.language)
				: typeof item === 'number'
					? ['story', 'completion'].includes(field)
						? t('metadata.hours', { hours: formatCollectionNumber(item, i18n.language, 0) })
						: formatCollectionNumber(item, i18n.language, 0)
					: item
	const sourceName = (source: string, field?: MetadataField, provider?: string | null) =>
		source === 'steam'
			? 'Steam'
			: source === 'dekudeals'
				? field === 'critic' && provider
					? t('metadata.criticViaDeku', { provider })
					: field === 'story' || field === 'completion'
						? t('metadata.durationSource')
						: 'Deku Deals'
				: ({ wikidata: 'Wikidata', steamgriddb: 'SteamGridDB', launchbox: 'LaunchBox', nintendo: 'Nintendo' }[source] ?? source)
	const sourceUrl = metadataSourceUrl
	const selectArtworkOption = (role: MetadataArtworkRole, option: MetadataArtworkOption) => {
		setSelectedArtworkAssets((current) => ({ ...current, [role]: option.assetId }))
		setSelected((current) => (current.includes(role) ? current : [...current, role]))
	}
	const dismissArtworkOption = (role: MetadataArtworkRole, option: MetadataArtworkOption) => {
		setSelectedArtworkAssets((current) => (current[role] === option.assetId ? { ...current, [role]: undefined } : current))
		if (selectedArtworkAssets[role] === option.assetId) setSelected((current) => current.filter((field) => field !== role))
	}
	return (
		<CollectionSheet
			open
			onClose={cancel}
			closeDisabled={busy && phase.current === 'save'}
			title={t('metadata.title')}
			subtitle={game.name}
			wide
			className='gdb-metadata-sheet'
			footer={
				<>
					<button type='button' className='gdb-button' disabled={busy && phase.current === 'save'} onClick={cancel}>
						{t(jobReview ? 'metadata.jobs.backToResults' : 'metadata.cancel')}
					</button>
					{preview ? (
						<>
							<button type='button' className='gdb-text-button' disabled={busy} onClick={returnToSettings}>
								{t('metadata.back')}
							</button>
							{expired && phase.current !== 'save' ? (
								<button
									type='button'
									className='gdb-button gdb-button--primary'
									disabled={busy}
									onClick={() => {
										void lookup(undefined, true)
									}}>
									{t(busy ? 'metadata.looking' : 'metadata.refreshReview')}
									<CollectionIcon name='refresh' />
								</button>
							) : (
								<button
									type='button'
									className='gdb-button gdb-button--primary'
									disabled={busy || !preview.token || !selected.length || error === 'conflict' || error === 'lookup'}
									onClick={() => {
										void save()
									}}>
									{t('metadata.save')}
									<CollectionIcon name='check' />
								</button>
							)}
						</>
					) : (
						<button
							type='button'
							className='gdb-button gdb-button--primary'
							disabled={busy}
							onClick={() => {
								void lookup()
							}}>
							{t(busy ? 'metadata.looking' : 'metadata.lookup')}
							<CollectionIcon name='search' />
						</button>
					)}
				</>
			}>
			{jobReview && (
				<div className='gdb-metadata-review-nav'>
					<button type='button' className='gdb-text-button' disabled={busy || !jobReview.previous} onClick={jobReview.previous}>
						<CollectionIcon name='back' />
						{t('metadata.jobs.previousChoice')}
					</button>
					<span>{t('metadata.jobs.choicePosition', { position: jobReview.position, total: jobReview.total })}</span>
					<button type='button' className='gdb-text-button' disabled={busy || !jobReview.next} onClick={jobReview.next}>
						{t('metadata.jobs.nextChoice')}
						<CollectionIcon name='arrow' />
					</button>
				</div>
			)}
			{(error || (expired && phase.current !== 'save')) && (
				<div className='gdb-error' role='alert'>
					<p>{t(error === 'lookup' ? 'metadata.lookupFailed' : error === 'save' ? 'metadata.saveFailed' : expired ? 'metadata.reviewExpired' : 'metadata.conflict')}</p>
					{error === 'conflict' && !expired && (
						<button
							type='button'
							className='gdb-text-button'
							disabled={busy}
							onClick={() => {
								void lookup(undefined, true)
							}}>
							{t('metadata.lookup')}
						</button>
					)}
				</div>
			)}
			{!preview ? (
				<div className='gdb-form'>
					<p className='gdb-hint'>{t('metadata.sourceOrder')}</p>
					<fieldset className='gdb-metadata-mode'>
						<legend>{t('metadata.mode')}</legend>
						<label>
							<input type='radio' name='metadata-mode' checked={!overwrite} disabled={busy} onChange={() => setOverwrite(false)} />
							{t('metadata.emptyOnly')}
						</label>
						<label>
							<input type='radio' name='metadata-mode' checked={overwrite} disabled={busy} onChange={() => setOverwrite(true)} />
							{t('metadata.overwrite')}
						</label>
					</fieldset>
					{overwrite && <p className='gdb-hint'>{t('metadata.replaceRefresh')}</p>}
					<label className='gdb-check-label'>
						<input type='checkbox' checked={critic} disabled={busy} onChange={(event) => setCritic(event.target.checked)} />
						{t('metadata.includeCritic')}
					</label>
					<div className='gdb-metadata-artwork'>
						<div className='gdb-metadata-artwork-row'>
							<label className='gdb-check-label'>
								<input type='checkbox' checked={artwork} disabled={busy} onChange={(event) => setArtwork(event.target.checked)} />
								{t('metadata.includeArtwork')}
							</label>
							{artwork && (
								<label className='gdb-metadata-artwork-source'>
									<span>{t('metadata.artworkSourceShort')}</span>
									<select
										ref={artworkSourceSelect}
										aria-label={t('metadata.artworkSource')}
										value={artworkProvider}
										disabled={busy}
										onChange={(event) => changeArtworkProvider(event.target.value as MetadataArtworkProvider)}>
										{sourceOptions.map((option) => (
											<option key={option.id} value={option.id}>
												{option.label}
											</option>
										))}
										<option value='all'>{t('metadata.artworkMultipleSources')}</option>
									</select>
								</label>
							)}
							{artwork && artworkProvider !== 'all' && (
								<button
									type='button'
									className='gdb-text-button gdb-artwork-settings-action'
									disabled={busy}
									onClick={() => {
										changeArtworkProvider('all')
										artworkSourceSelect.current?.focus()
									}}>
									{t('metadata.artworkMultipleSources')}
								</button>
							)}
						</div>
						{artwork && artworkProvider === 'all' && (
							<div className='gdb-metadata-artwork-roles' role='group' aria-label={t('metadata.artworkMultipleSources')}>
								{sourceOptions.map((option) => (
									<label key={option.id}>
										<input
											type='checkbox'
											checked={activeSources.includes(option.id)}
											disabled={busy || (activeSources.length === 1 && activeSources[0] === option.id)}
											onChange={() => toggleArtworkSource(option.id)}
										/>
										{option.label}
									</label>
								))}
							</div>
						)}
						{artwork && (
							<div className='gdb-metadata-artwork-roles' role='group' aria-label={t('metadata.artworkRoles')}>
								{(['logo', 'hero', 'cover'] as const).map((role) => (
									<div key={role} className='gdb-metadata-artwork-role'>
										<label>
											<input
												type='checkbox'
												checked={artworkRoles[role]}
												disabled={busy}
												onChange={(event) => setArtworkRoles((current) => ({ ...current, [role]: event.target.checked }))}
											/>
											{t(`metadata.fields.${role}`)}
										</label>
										{role === 'logo' && canIncludeWordmarks && (
											<button
												type='button'
												className='gdb-button gdb-artwork-settings-action'
												aria-pressed={wordmarks}
												disabled={busy || !artworkRoles.logo}
												onClick={() => setWordmarks((value) => !value)}>
												{t('metadata.artworkIncludeWordmarks')}
											</button>
										)}
									</div>
								))}
							</div>
						)}
					</div>
					<label className='gdb-check-label'>
						<input type='checkbox' checked={durations} disabled={busy} onChange={(event) => setDurations(event.target.checked)} />
						{t('metadata.includeDurations')}
					</label>
					<p className='gdb-hint'>{t('metadata.durationPrivacy')}</p>
				</div>
			) : (
				<>
					{reviewRefreshed && preview.fields.length > 0 && (
						<p className='gdb-hint' role='status'>
							{t('metadata.reviewRefreshed')}
						</p>
					)}
					{preview.notices.map((notice) => (
						<p key={notice} className='gdb-hint'>
							{t(`metadata.${notice}`, { defaultValue: t('metadata.noChanges') })}
						</p>
					))}
					{preview.matches.length > 0 && (
						<details
							className='gdb-metadata-identities'
							open={!preview.fields.length || preview.notices.some((notice) => notice.startsWith('choose') || notice === 'editionMismatch')}>
							<summary>{t('metadata.identity')}</summary>
							<div>
								{preview.matches.map((identity) => (
									<button
										type='button'
										className='gdb-button'
										key={identity.url}
										disabled={busy || (game.steamAppId != null && identity.steamAppId != null && game.steamAppId !== identity.steamAppId)}
										onClick={() => {
											void lookup(identity, preview.fields.length > 0)
										}}>
										<span>
											<b>{identity.name}</b>
											<small>
												{[
													identity.steamGridDbId ? `${sourceName(identity.source)} #${identity.steamGridDbId}` : sourceName(identity.source),
													identity.releaseYear?.toString(),
													identity.platforms?.join(', '),
												]
													.filter(Boolean)
													.join(' · ')}
											</small>
										</span>
										<CollectionIcon name='arrow' />
									</button>
								))}
							</div>
						</details>
					)}
					{preview.fields.length > 0 && (
						<fieldset className='gdb-metadata-fields'>
							<legend>{t('metadata.review')}</legend>
							{preview.fields.map((candidate) => {
								const artworkOptions = isArtworkField(candidate.field) ? (preview.artworkOptions?.[candidate.field] ?? []) : []
								const chosenAssetId = isArtworkField(candidate.field) ? selectedArtworkAssets[candidate.field] : undefined
								return (
									<div className='gdb-metadata-field' key={candidate.field}>
										<label>
											<input
												type='checkbox'
												checked={selected.includes(candidate.field)}
												disabled={busy || Boolean(artworkOptions.length && !chosenAssetId)}
												onChange={(event) =>
													setSelected((current) => (event.target.checked ? [...new Set([...current, candidate.field])] : current.filter((field) => field !== candidate.field)))
												}
											/>
											<b>{t(`metadata.fields.${candidate.field}`)}</b>
										</label>
										{isArtworkField(candidate.field) && (
											<button type='button' className='gdb-text-button gdb-metadata-change-artwork' disabled={busy} onClick={returnToSettings}>
												{t('metadata.changeArtworkSource')}
											</button>
										)}
										{(['current', 'suggested'] as const).map((version) => {
											if (isArtworkField(candidate.field) && artworkOptions.length > 0)
												return version === 'current' ? null : (
													<GameArtworkAlternatives
														key={`${candidate.field}:${preview.token ?? 'legacy'}`}
														gameId={game.id}
														name={game.name}
														role={candidate.field}
														currentValue={typeof candidate.current === 'string' ? candidate.current : ''}
														options={artworkOptions}
														selectedAssetId={chosenAssetId}
														selectedLabel='metadata.artworkSelectedToSave'
														onUse={(option) => selectArtworkOption(candidate.field as MetadataArtworkRole, option)}
														onDismiss={(option) => dismissArtworkOption(candidate.field as MetadataArtworkRole, option)}
													/>
												)
											const item = version === 'current' ? candidate.current : candidate.value
											return (
												<div key={version} className={isArtworkField(candidate.field) ? 'gdb-metadata-artwork-value' : undefined}>
													{isArtworkField(candidate.field) ? (
														<>
															<GameArtworkPreview
																role={candidate.field}
																value={typeof item === 'string' ? item : ''}
																label={t(`metadata.fields.${candidate.field}`)}
																name={game.name}
																caption={t(`metadata.${version}Image`, { role: t(`metadata.fields.${candidate.field}`) })}
																imageAlt={t(`metadata.${version}ImageAlt`, { role: t(`metadata.fields.${candidate.field}`), name: game.name })}
																showDimensions
															/>
															{typeof item === 'string' && item.trim() && (
																<details className='gdb-metadata-artwork-url'>
																	<summary>{t('metadata.imageUrl')}</summary>
																	<code>{item}</code>
																</details>
															)}
														</>
													) : (
														<>
															<small>{t(`metadata.${version}`)}</small>
															<span>
																{value(item, candidate.field)}
																{candidate.field === 'critic' && item != null && (
																	<>
																		{' '}
																		/100 ·{' '}
																		{version === 'suggested' ? (candidate.criticProvider ?? 'Metacritic') : (candidate.currentCriticProvider ?? t('metadata.accountDefault'))}
																	</>
																)}
															</span>
														</>
													)}
												</div>
											)
										})}
										{candidate.sourceHours != null && (
											<p className='gdb-metadata-duration-note'>
												{t(candidate.sourceHours !== candidate.value ? 'metadata.durationRounded' : 'metadata.durationEstimate', {
													source: formatCollectionNumber(candidate.sourceHours, i18n.language, 2),
													saved: candidate.value,
												})}
											</p>
										)}
										{candidate.criticScope === 'listed-platform' && <p className='gdb-metadata-duration-note'>{t('metadata.criticPlatformScope')}</p>}
										{candidate.unchanged && <p className='gdb-metadata-duration-note'>{t('metadata.alreadyMatches')}</p>}
										{/* Explicit native-link tab stops also work with WebKit's restricted link-tabbing policy. */}
										{!(isArtworkField(candidate.field) && artworkOptions.length > 0) && (
											<a href={sourceUrl(candidate.url)} tabIndex={sourceUrl(candidate.url) ? 0 : undefined} target='_blank' rel='noopener noreferrer'>
												{t('metadata.source', { source: sourceName(candidate.source, candidate.field, candidate.criticProvider) })}
												<CollectionIcon name='external' />
											</a>
										)}
										{candidate.criticUrl && metadataCriticUrl(candidate.criticProvider, candidate.criticUrl) && (
											<a href={candidate.criticUrl} tabIndex={0} target='_blank' rel='noopener noreferrer'>
												{t('metadata.providerPage', { provider: candidate.criticProvider })}
												<CollectionIcon name='external' />
											</a>
										)}
									</div>
								)
							})}
						</fieldset>
					)}
				</>
			)}
		</CollectionSheet>
	)
}
