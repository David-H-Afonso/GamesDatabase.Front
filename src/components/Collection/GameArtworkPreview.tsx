import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import OptimizedImage from '@/components/elements/OptimizedImage/OptimizedImage'
import type { GameArtworkRole } from '@/models/api/SteamArtwork'
import { safeArtworkUrl } from '@/utils/artworkImage'
import './GameArtworkPreview.scss'

/** Preview this exact source, never a substituted image or artwork role. */
export const GameArtworkPreview = ({
	role,
	value,
	label,
	name,
	caption,
	imageAlt,
	showDimensions = false,
	loading = 'eager',
}: {
	role: GameArtworkRole
	value: string
	label: string
	name: string
	caption?: string
	imageAlt?: string
	showDimensions?: boolean
	loading?: 'lazy' | 'eager'
}) => {
	const { t } = useTranslation()
	const source = safeArtworkUrl(value)
	const [loaded, setLoaded] = useState<{ source: string; width: number; height: number } | null>(null)
	const [failedSource, setFailedSource] = useState<string | null>(null)
	const state = !value.trim() ? 'empty' : !source ? 'invalid' : failedSource === source ? 'failed' : loaded?.source === source ? 'loaded' : 'loading'
	const isLoading = state === 'loading'
	return (
		<figure
			className={`gdb-editor-artwork-preview gdb-editor-artwork-preview--${role}`}
			aria-label={caption ?? t('gallery.detail.artworkPreviewLabel', { role: label })}
			data-state={state}>
			<div className='gdb-editor-artwork-preview__frame' aria-busy={isLoading}>
				{source && state !== 'failed' ? (
					<OptimizedImage
						key={source}
						src={source}
						alt={imageAlt ?? t('gallery.detail.artworkPreviewAlt', { role: label, name: name.trim() })}
						width={role === 'hero' ? 480 : 192}
						quality='high'
						loading={loading}
						onLoad={(image) => setLoaded({ source, width: image.naturalWidth, height: image.naturalHeight })}
						onError={() => setFailedSource(source)}
						imageUnavailableText={t('gallery.detail.artworkPreviewFailed')}
					/>
				) : (
					<p>{t(`gallery.detail.artworkPreview${state === 'empty' ? 'Empty' : state === 'invalid' ? 'Invalid' : 'Failed'}`)}</p>
				)}
				{isLoading && (
					<span className='sr-only' role='status'>
						{t('gallery.detail.artworkPreviewLoading')}
					</span>
				)}
			</div>
			<figcaption>
				{caption ?? t('gallery.detail.artworkPreview')}
				{showDimensions && state === 'loaded' && loaded && loaded.width > 0 && loaded.height > 0 && (
					<span className='gdb-editor-artwork-preview__dimensions'>
						{loaded.width} × {loaded.height} px
					</span>
				)}
			</figcaption>
		</figure>
	)
}
