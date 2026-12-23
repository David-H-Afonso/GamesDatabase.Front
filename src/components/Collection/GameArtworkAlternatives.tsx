import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MetadataArtworkOption, MetadataArtworkRole } from '@/models/api/GameMetadata'
import { setMetadataArtworkPreference } from '@/services/GamesService/GameMetadataService'
import { metadataSourceUrl } from '@/utils/gameMetadataLinks'
import { GameArtworkPreview } from './GameArtworkPreview'
import { CollectionIcon } from './CollectionIcon'
import './GameArtworkAlternatives.scss'

const artworkSources: Record<string, string> = {
	steam: 'Steam',
	steamgriddb: 'SteamGridDB',
	launchbox: 'LaunchBox',
	wikidata: 'Wikidata',
	dekudeals: 'Deku Deals',
	nintendo: 'Nintendo',
}

interface Props {
	gameId: number
	name: string
	role: MetadataArtworkRole
	currentValue: string | null | undefined
	options: MetadataArtworkOption[]
	selectedAssetId?: string
	selectedLabel?: string
	onUse: (option: MetadataArtworkOption) => void
	onDismiss?: (option: MetadataArtworkOption) => void
}

/** Shared, inline comparison. Navigation is local; only preference actions write. */
export const GameArtworkAlternatives = ({ gameId, name, role, currentValue, options, selectedAssetId, selectedLabel, onUse, onDismiss }: Props) => {
	const { t } = useTranslation()
	const [activeIndex, setActiveIndex] = useState(0)
	const [dismissedIds, setDismissedIds] = useState<string[]>([])
	const [lastDismissed, setLastDismissed] = useState<{ option: MetadataArtworkOption; index: number } | null>(null)
	const [preferenceBusy, setPreferenceBusy] = useState(false)
	const [preferenceFailed, setPreferenceFailed] = useState(false)
	const preferenceRequest = useRef(false)
	const visible = options.filter((option) => !dismissedIds.includes(option.assetId))
	const active = visible[Math.min(activeIndex, Math.max(visible.length - 1, 0))]
	const selected = options.find((option) => option.assetId === selectedAssetId)
	const roleLabel = t(`metadata.fields.${role}`)
	const sourceUrl = active && metadataSourceUrl(active.url)
	const steamHeroStyle = active?.assetId === 'steam-hero-store' ? 'store' : active?.assetId === 'steam-hero-panorama' ? 'panorama' : null
	const suggestedCaption = steamHeroStyle
		? t(`gallery.detail.steamHeroStyles.${steamHeroStyle}`)
		: active?.assetId.startsWith('wordmark-')
			? t('metadata.artworkWordmark')
			: t('metadata.suggestedImage', { role: roleLabel })
	const setPreference = async (option: MetadataArtworkOption, dismissed: boolean) => {
		if (!option.selectionToken || preferenceRequest.current) return
		preferenceRequest.current = true
		setPreferenceBusy(true)
		setPreferenceFailed(false)
		try {
			await setMetadataArtworkPreference(gameId, option.selectionToken, dismissed)
			if (dismissed) {
				const index = visible.findIndex((item) => item.assetId === option.assetId)
				setDismissedIds((current) => (current.includes(option.assetId) ? current : [...current, option.assetId]))
				setLastDismissed({ option, index: Math.max(0, index) })
				setActiveIndex(Math.min(Math.max(0, index), Math.max(visible.length - 2, 0)))
				onDismiss?.(option)
			} else {
				setDismissedIds((current) => current.filter((id) => id !== option.assetId))
				setActiveIndex(lastDismissed?.index ?? 0)
				setLastDismissed(null)
			}
		} catch {
			setPreferenceFailed(true)
		} finally {
			preferenceRequest.current = false
			setPreferenceBusy(false)
		}
	}

	return (
		<section className='gdb-artwork-comparison' aria-label={t('metadata.artworkComparison', { role: roleLabel })}>
			<div className='gdb-artwork-comparison__previews'>
				<GameArtworkPreview
					role={role}
					value={currentValue ?? ''}
					label={roleLabel}
					name={name}
					caption={t('metadata.currentImage', { role: roleLabel })}
					imageAlt={t('metadata.currentImageAlt', { role: roleLabel, name })}
					showDimensions
				/>
				<GameArtworkPreview
					role={role}
					value={active?.value ?? ''}
					label={roleLabel}
					name={name}
					caption={suggestedCaption}
					imageAlt={t('metadata.suggestedImageAlt', { role: roleLabel, name })}
					showDimensions
				/>
			</div>

			{selected && selected.assetId !== active?.assetId && (
				<div className='gdb-artwork-comparison__selected'>
					<GameArtworkPreview
						role={role}
						value={selected.value}
						label={roleLabel}
						name={name}
						caption={t(selectedLabel ?? 'metadata.artworkSelectedToSave', { role: roleLabel })}
						imageAlt={t('metadata.suggestedImageAlt', { role: roleLabel, name })}
					/>
				</div>
			)}

			{active ? (
				<>
					<div className='gdb-artwork-comparison__provenance'>
						<a href={sourceUrl || undefined} tabIndex={sourceUrl ? 0 : undefined} target='_blank' rel='noopener noreferrer'>
							{t('metadata.source', { source: artworkSources[active.source] ?? active.source })}
							<CollectionIcon name='external' />
						</a>
						<span aria-live='polite'>{t('metadata.artworkPosition', { position: visible.findIndex((item) => item.assetId === active.assetId) + 1, total: visible.length })}</span>
					</div>
					<div className='gdb-artwork-comparison__actions'>
						<button
							type='button'
							className='gdb-button'
							disabled={preferenceBusy || visible.length < 2}
							onClick={() => setActiveIndex((index) => (index - 1 + visible.length) % visible.length)}>
							<CollectionIcon name='back' />
							{t('metadata.artworkPrevious')}
						</button>
						<button type='button' className='gdb-button' disabled={preferenceBusy || visible.length < 2} onClick={() => setActiveIndex((index) => (index + 1) % visible.length)}>
							{t('metadata.artworkNext')}
							<CollectionIcon name='arrow' />
						</button>
						<button type='button' className='gdb-button gdb-button--primary' aria-pressed={selectedAssetId === active.assetId} onClick={() => onUse(active)}>
							{t('metadata.artworkUse')}
							{selectedAssetId === active.assetId && <CollectionIcon name='check' />}
						</button>
						{active.source === 'steamgriddb' && active.selectionToken && (
							<button
								type='button'
								className='gdb-text-button'
								disabled={preferenceBusy}
								onClick={() => {
									void setPreference(active, true)
								}}>
								{t('metadata.artworkDismiss')}
							</button>
						)}
					</div>
				</>
			) : (
				<p className='gdb-hint' role='status'>
					{t(options.length ? 'metadata.artworkNoAlternatives' : 'metadata.artworkNoResults')}
				</p>
			)}

			{lastDismissed && (
				<p className='gdb-artwork-comparison__undo'>
					<span role='status' aria-live='polite'>
						{t('metadata.artworkDismissed')}
					</span>
					<button
						type='button'
						className='gdb-text-button'
						disabled={preferenceBusy}
						onClick={() => {
							void setPreference(lastDismissed.option, false)
						}}>
						{t('metadata.artworkUndo')}
					</button>
				</p>
			)}
			{preferenceFailed && (
				<p className='gdb-error' role='alert'>
					{t('metadata.artworkPreferenceFailed')}
				</p>
			)}
		</section>
	)
}
