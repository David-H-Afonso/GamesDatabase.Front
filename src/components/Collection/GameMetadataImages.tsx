import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import OptimizedImage from '@/components/elements/OptimizedImage/OptimizedImage'
import type { MetadataArtworkOption, MetadataArtworkRole } from '@/models/api/GameMetadata'
import { setMetadataArtworkPreference } from '@/services/GamesService/GameMetadataService'
import { metadataSourceUrl } from '@/utils/gameMetadataLinks'
import { metadataSourceNames } from '@/utils/gameMetadataReview'
import { safeArtworkUrl } from '@/utils/artworkImage'
import { CollectionIcon } from './CollectionIcon'

interface Props {
	gameId: number
	name: string
	role: MetadataArtworkRole
	current: string
	options: MetadataArtworkOption[]
	chosen?: string
	busy: boolean
	onChoose: (option?: MetadataArtworkOption) => void
	onMoreLogos?: () => void
}

/** Every alternative at a glance. Picking one changes the draft; only "don't show again" writes by itself. */
export const GameMetadataImages = ({ gameId, name, role, current, options, chosen, busy, onChoose, onMoreLogos }: Props) => {
	const { t } = useTranslation()
	const group = useId()
	const [sizes, setSizes] = useState<Record<string, string>>({})
	const [dismissed, setDismissed] = useState<MetadataArtworkOption[]>([])
	const [preference, setPreference] = useState<'busy' | 'failed' | null>(null)
	const pending = useRef(false)
	const strip = useRef<HTMLDivElement>(null)
	const roleLabel = t(`metadata.fields.${role}`)
	const visible = options.filter((option) => !dismissed.some((item) => item.assetId === option.assetId))
	const active = visible.find((option) => option.assetId === chosen)
	const activeUrl = active && metadataSourceUrl(active.url)
	const last = dismissed[dismissed.length - 1]
	const setHidden = async (option: MetadataArtworkOption, hidden: boolean) => {
		if (!option.selectionToken || pending.current) return
		pending.current = true
		setPreference('busy')
		try {
			await setMetadataArtworkPreference(gameId, option.selectionToken, hidden)
			setDismissed((items) => (hidden ? [...items, option] : items.filter((item) => item.assetId !== option.assetId)))
			onChoose(hidden ? undefined : option)
			setPreference(null)
			strip.current?.querySelector('input')?.focus({ preventScroll: true })
		} catch {
			setPreference('failed')
		} finally {
			pending.current = false
		}
	}
	const tile = (key: string, value: string, caption: string, alt: string, checked: boolean, choose: () => void) => (
		<label key={key} className='gdb-metadata-tile' data-empty={!value || undefined}>
			<input type='radio' name={group} checked={checked} disabled={busy} onChange={choose} />
			<span className='gdb-metadata-tile__frame'>
				{safeArtworkUrl(value) ? (
					<OptimizedImage
						src={value}
						alt={alt}
						width={role === 'hero' ? 480 : 192}
						quality='high'
						onLoad={(image) => setSizes((all) => ({ ...all, [value]: `${image.naturalWidth} × ${image.naturalHeight}` }))}
						imageUnavailableText={t('metadata.images.failed')}
					/>
				) : (
					<CollectionIcon name='close' />
				)}
				<CollectionIcon name='check' className='gdb-metadata-tile__check' />
			</span>
			<span className='gdb-metadata-tile__caption'>{caption}</span>
		</label>
	)
	return (
		<fieldset className='gdb-metadata-images' data-role={role}>
			<legend>{roleLabel}</legend>
			<div ref={strip} className='gdb-metadata-images__strip'>
				{tile('current', current, t(current ? 'metadata.images.current' : 'metadata.images.none'), t('metadata.images.currentAlt', { role: roleLabel, name }), !active, () =>
					onChoose()
				)}
				{visible.map((option, index) =>
					tile(
						option.assetId || option.value,
						option.value,
						metadataSourceNames[option.source] ?? option.source,
						t('metadata.images.optionAlt', { role: roleLabel, name, position: index + 1, total: visible.length }),
						option === active,
						() => onChoose(option)
					)
				)}
				{onMoreLogos && (
					<button type='button' className='gdb-metadata-tile' disabled={busy} onClick={onMoreLogos}>
						<span className='gdb-metadata-tile__frame'>
							<CollectionIcon name='search' />
						</span>
						<span className='gdb-metadata-tile__caption'>{t('metadata.images.moreLogos')}</span>
					</button>
				)}
			</div>
			{active && (
				<p className='gdb-metadata-images__chosen'>
					<span>{dimensions(active, sizes)}</span>
					{activeUrl && (
						<a href={activeUrl} tabIndex={0} target='_blank' rel='noopener noreferrer'>
							{t('metadata.images.source', { source: metadataSourceNames[active.source] ?? active.source })}
							<CollectionIcon name='external' />
						</a>
					)}
					{active.source === 'steamgriddb' && active.selectionToken && (
						<button type='button' className='gdb-text-button' disabled={busy || preference === 'busy'} onClick={() => void setHidden(active, true)}>
							{t('metadata.artworkDismiss')}
						</button>
					)}
				</p>
			)}
			{last && (
				<p className='gdb-metadata-images__chosen'>
					<span role='status'>{t('metadata.images.dismissed')}</span>
					<button type='button' className='gdb-text-button' disabled={busy || preference === 'busy'} onClick={() => void setHidden(last, false)}>
						{t('metadata.artworkUndo')}
					</button>
				</p>
			)}
			{preference === 'failed' && (
				<p className='gdb-error' role='alert'>
					{t('metadata.artworkPreferenceFailed')}
				</p>
			)}
		</fieldset>
	)
}
const dimensions = (active: MetadataArtworkOption, sizes: Record<string, string>) =>
	active.width && active.height ? `${active.width} × ${active.height} px` : sizes[active.value] ? `${sizes[active.value]} px` : ''
