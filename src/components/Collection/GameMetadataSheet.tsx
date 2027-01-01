import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game } from '@/models/api/Game'
import type { MetadataCandidate, MetadataField } from '@/models/api/GameMetadata'
import { useGameMetadataReview } from '@/hooks/useGameMetadataReview'
import { metadataCriticUrl, metadataSourceUrl } from '@/utils/gameMetadataLinks'
import {
	artworkChoices,
	failedSources,
	gameCandidates,
	isArtworkField,
	matchesCurrent,
	metadataArtworkRoles,
	metadataSourceNames,
	missingFields,
	suggestsEmptyField,
} from '@/utils/gameMetadataReview'
import { invalidateCollection } from '@/services/CollectionService/collectionEvents'
import { formatCollectionDate, formatCollectionNumber } from '@/utils/collectionFormatting'
import type { MetadataJobReview } from './gameMetadataContext'
import { CollectionSheet } from './CollectionSheet'
import { CollectionIcon } from './CollectionIcon'
import { GameMetadataMatch } from './GameMetadataMatch'
import { GameMetadataImages } from './GameMetadataImages'
import './GameMetadataSheet.scss'

/** Looks the game up at once, says which game it found and proposes changes. Only Save writes. */
export const GameMetadataSheet = ({ game, onClose, jobReview }: { game: Game; onClose: () => void; jobReview?: MetadataJobReview }) => {
	const { t, i18n } = useTranslation()
	const modeName = useId()
	const review = useGameMetadataReview(game, {
		jobId: jobReview?.jobId,
		onSaved: () => {
			invalidateCollection()
			if (jobReview) jobReview.resolved()
			else onClose()
		},
	})
	const { preview, phase, error, expired, facts, images, selected } = review
	const busy = phase !== null,
		saving = phase === 'save'
	const close = () => {
		if (!review.isSaving()) onClose()
	}
	const candidates = preview ? gameCandidates(preview) : []
	const fields = preview?.fields.filter((field) => !isArtworkField(field.field)) ?? []
	const same = fields.filter(matchesCurrent)
	const added = fields.filter((field) => !same.includes(field) && suggestsEmptyField(field))
	const changed = fields.filter((field) => !same.includes(field) && !suggestsEmptyField(field))
	const imagesPending = review.artwork !== null
	const artwork = preview && !imagesPending ? metadataArtworkRoles.map((role) => ({ role, options: artworkChoices(preview, role) })) : []
	const missing = preview ? missingFields(game, preview).filter((field) => !imagesPending || !isArtworkField(field)) : []
	const failed = preview ? failedSources(preview) : []
	const dekuDeals =
		review.selectedCandidate && preview?.notices.some((notice) => notice === 'chooseDurationIdentity' || notice === 'editionMismatch')
			? candidates.filter((candidate) => !candidate.selected).flatMap((candidate) => candidate.sources.filter((source) => source.source === 'dekudeals' && source.dekuDealsSlug))
			: []
	const names = (items: readonly MetadataField[]) => new Intl.ListFormat(i18n.resolvedLanguage, { type: 'conjunction' }).format(items.map((field) => t(`metadata.fields.${field}`)))
	const value = (item: string | number | null, field: MetadataField, provider?: string | null) => {
		if (item == null || item === '') return t('metadata.empty')
		if (field === 'released' && typeof item === 'string') return formatCollectionDate(item, i18n.language)
		if (typeof item !== 'number') return item
		const number = formatCollectionNumber(item, i18n.language, 0)
		return field === 'critic' ? `${number}/100${provider ? ` ${provider}` : ''}` : t('metadata.hours', { hours: number })
	}
	const row = (field: MetadataCandidate) => {
		const url = metadataSourceUrl(field.url)
		const criticUrl = metadataCriticUrl(field.criticProvider, field.criticUrl) ? field.criticUrl : undefined
		const rounded = field.sourceHours != null && field.sourceHours !== field.value
		return (
			<li key={field.field} className='gdb-metadata-row'>
				<label>
					<input type='checkbox' checked={facts.includes(field.field)} disabled={busy} onChange={(event) => review.toggleFact(field.field, event.target.checked)} />
					<span className='gdb-metadata-row__name'>{t(`metadata.fields.${field.field}`)}</span>
					<span className='gdb-metadata-row__value'>
						{!suggestsEmptyField(field) && (
							<>
								<del>
									<span className='sr-only'>{t('metadata.review.current')} </span>
									{value(field.current, field.field, field.currentCriticProvider ?? t('metadata.accountDefault'))}
								</del>
								<CollectionIcon name='arrow' />
							</>
						)}
						<ins>
							{!suggestsEmptyField(field) && <span className='sr-only'>{t('metadata.review.proposed')} </span>}
							{value(field.value, field.field, field.criticProvider)}
						</ins>
					</span>
				</label>
				<p>
					{url ? (
						<a href={url} tabIndex={0} target='_blank' rel='noopener noreferrer'>
							{field.field === 'story' || field.field === 'completion' ? t('metadata.durationSource') : (metadataSourceNames[field.source] ?? field.source)}
						</a>
					) : (
						<span>{metadataSourceNames[field.source] ?? field.source}</span>
					)}
					{criticUrl && (
						<a href={criticUrl} tabIndex={0} target='_blank' rel='noopener noreferrer'>
							{field.criticProvider}
						</a>
					)}
					{rounded && <span>{t('metadata.review.rounded', { source: formatCollectionNumber(field.sourceHours!, i18n.language, 2) })}</span>}
					{field.source === 'steamreviews' && <span>{t('metadata.review.steamDbRating')}</span>}
					{field.criticScope === 'own-platform' && <span>{t('metadata.review.ownPlatform')}</span>}
					{field.criticScope === 'listed-platform' && <span>{t(field.criticProvider === 'OpenCritic' ? 'metadata.review.allPlatforms' : 'metadata.review.otherPlatform')}</span>}
				</p>
			</li>
		)
	}
	const errorText =
		error === 'conflict'
			? 'metadata.conflict'
			: error === 'save'
				? 'metadata.saveFailed'
				: error === 'keep'
					? 'metadata.review.keepFailed'
					: error === 'limit'
						? 'metadata.review.limit'
						: error === 'lookup'
							? 'metadata.lookupFailed'
							: expired && !saving
								? 'metadata.reviewExpired'
								: null
	const mustRefresh = expired || error === 'conflict'
	return (
		<CollectionSheet
			open
			onClose={close}
			closeDisabled={saving}
			title={t('metadata.title')}
			subtitle={game.name}
			wide
			className='gdb-metadata-sheet'
			footer={
				<>
					<button type='button' className='gdb-button' disabled={saving} onClick={jobReview ? () => void review.keepAsIs() : close}>
						{t(jobReview ? 'metadata.review.keepAsIs' : 'metadata.cancel')}
					</button>
					{mustRefresh && !saving ? (
						<button type='button' className='gdb-button gdb-button--primary' disabled={busy} onClick={() => void review.refreshReview()}>
							{t(busy ? 'metadata.looking' : 'metadata.refreshReview')}
							<CollectionIcon name='refresh' />
						</button>
					) : (
						<button type='button' className='gdb-button gdb-button--primary' disabled={busy || !preview?.token || !selected.length} onClick={() => void review.save()}>
							{saving ? t('metadata.review.saving') : selected.length ? t('metadata.review.save', { count: selected.length }) : t('metadata.review.nothingSelected')}
							<CollectionIcon name='check' />
						</button>
					)}
				</>
			}>
			{jobReview && (
				<div className='gdb-metadata-review-nav'>
					<button type='button' className='gdb-text-button' disabled={saving || !jobReview.previous} onClick={jobReview.previous}>
						<CollectionIcon name='back' />
						{t('metadata.jobs.previousChoice')}
					</button>
					<span>{t('metadata.jobs.choicePosition', { position: jobReview.position, total: jobReview.total })}</span>
					<button type='button' className='gdb-text-button' disabled={saving || !jobReview.next} onClick={jobReview.next}>
						{t('metadata.jobs.nextChoice')}
						<CollectionIcon name='arrow' />
					</button>
				</div>
			)}
			{errorText && (
				<div className='gdb-error' role='alert'>
					<p>{t(errorText)}</p>
					{!preview && (
						<button type='button' className='gdb-text-button' disabled={busy} onClick={() => void review.searchTitle(review.search.name)}>
							{t('metadata.review.retry')}
						</button>
					)}
				</div>
			)}
			<GameMetadataMatch
				candidates={candidates}
				ready={preview !== null}
				busy={busy}
				searchName={review.search.name}
				linkedAppId={game.steamAppId}
				onSearch={(name) => void review.searchTitle(name)}
				onChoose={(candidate) => void review.choose(candidate)}
			/>
			<fieldset className='gdb-metadata-mode'>
				<legend>{t('metadata.review.mode')}</legend>
				<div>
					{(['missing', 'replace'] as const).map((mode) => (
						<label key={mode}>
							<input type='radio' name={modeName} checked={review.mode === mode} disabled={saving || phase === 'refresh'} onChange={() => review.setMode(mode)} />
							<span>{t(mode === 'missing' ? 'metadata.review.onlyMissing' : 'metadata.review.replaceToo')}</span>
						</label>
					))}
				</div>
				<p className='gdb-metadata-review__help'>{t(review.mode === 'missing' ? 'metadata.review.onlyMissingHelp' : 'metadata.review.replaceTooHelp')}</p>
			</fieldset>
			{phase === 'lookup' ? (
				<div className='gdb-metadata-loading'>
					<p role='status'>{t('metadata.review.looking')}</p>
					<span aria-hidden='true' />
					<span aria-hidden='true' />
					<span aria-hidden='true' />
				</div>
			) : (
				preview && (
					<div className='gdb-metadata-review' aria-busy={phase === 'refresh'}>
						{review.refreshed && fields.length > 0 && (
							<p className='gdb-hint' role='status'>
								{t('metadata.reviewRefreshed')}
							</p>
						)}
						{added.length > 0 && (
							<section>
								<h3>{t('metadata.review.added')}</h3>
								<ul>{added.map(row)}</ul>
							</section>
						)}
						{changed.length > 0 && (
							<section>
								<h3>{t('metadata.review.changed')}</h3>
								{review.mode === 'missing' && <p className='gdb-metadata-review__help'>{t('metadata.review.changedHelp')}</p>}
								<ul>{changed.map(row)}</ul>
							</section>
						)}
						{dekuDeals.length > 0 && (
							<section className='gdb-metadata-deku'>
								<p>{t('metadata.review.chooseDekuDeals')}</p>
								<div>
									{dekuDeals.map((source) => (
										<button key={source.url} type='button' className='gdb-button' disabled={busy} onClick={() => void review.chooseDekuDeals(source.dekuDealsSlug!)}>
											{[source.name, source.releaseYear && `(${source.releaseYear})`].filter(Boolean).join(' ')}
										</button>
									))}
								</div>
							</section>
						)}
						{review.artwork === 'loading' && (
							<section className='gdb-metadata-images-wait'>
								<h3>{t('metadata.review.images')}</h3>
								<p className='gdb-metadata-review__help' role='status'>
									{t('metadata.review.lookingImages')}
								</p>
								<div aria-hidden='true'>
									<span />
									<span />
									<span />
								</div>
							</section>
						)}
						{review.artwork === 'failed' && (
							<div className='gdb-metadata-review__failed'>
								<p>{t('metadata.review.imagesFailed')}</p>
								<button type='button' className='gdb-text-button' disabled={busy} onClick={review.retryImages}>
									{t('metadata.review.retry')}
								</button>
							</div>
						)}
						{artwork.some((item) => item.options.length > 0) && (
							<section>
								<h3>{t('metadata.review.images')}</h3>
								{artwork
									.filter((item) => item.options.length > 0)
									.map(({ role, options }) => (
										<GameMetadataImages
											key={`${role}:${preview.token}`}
											gameId={game.id}
											name={game.name}
											role={role}
											current={game[role] ?? ''}
											options={options}
											chosen={images[role]}
											busy={busy}
											onChoose={(option) => review.chooseImage(role, option)}
											onMoreLogos={role === 'logo' && !review.wordmarks ? () => void review.showWordmarks() : undefined}
										/>
									))}
							</section>
						)}
						{!imagesPending && preview.fields.length > 0 && !added.length && !changed.length && artwork.every((item) => !item.options.length) && (
							<p>{t('metadata.review.upToDate')}</p>
						)}
						{(same.length > 0 || missing.length > 0) && preview.fields.length > 0 && (
							<div className='gdb-metadata-review__notes'>
								{same.length > 0 && <p>{t('metadata.review.same', { fields: names(same.map((field) => field.field)) })}</p>}
								{missing.length > 0 && <p>{t('metadata.review.missing', { fields: names(missing) })}</p>}
							</div>
						)}
						{failed.length > 0 && (missing.length > 0 || !preview.fields.length) && (
							<div className='gdb-metadata-review__failed'>
								<p>{t('metadata.review.failedSources', { sources: new Intl.ListFormat(i18n.resolvedLanguage).format(failed) })}</p>
								<button type='button' className='gdb-text-button' disabled={busy} onClick={() => void review.refreshReview()}>
									{t('metadata.review.retry')}
								</button>
							</div>
						)}
					</div>
				)
			)}
		</CollectionSheet>
	)
}
