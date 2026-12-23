import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game } from '@/models/api/Game'
import type { MetadataArtworkOption, MetadataArtworkRole, MetadataIdentity, MetadataPreview } from '@/models/api/GameMetadata'
import { previewGameMetadata } from '@/services/GamesService/GameMetadataService'
import { GameArtworkAlternatives } from './GameArtworkAlternatives'
import { CollectionIcon } from './CollectionIcon'

interface Props {
	game: Game
	role: MetadataArtworkRole
	currentValue: string
	selectedAssetId?: string
	selectedLabel?: string
	onUse: (option: MetadataArtworkOption) => void
	onDismiss?: (option: MetadataArtworkOption) => void
	onReturn: () => void
}

const validSteamAppId = (value: number | null | undefined): value is number => Number.isSafeInteger(value) && Number(value) > 0 && Number(value) <= 2147483647

/** Performs one role-scoped lookup in-place; changing edition aborts its predecessor. */
export const GameArtworkAlternativeSearch = ({ game, role, currentValue, selectedAssetId, selectedLabel, onUse, onDismiss, onReturn }: Props) => {
	const { t } = useTranslation()
	const [preview, setPreview] = useState<MetadataPreview | null>(null)
	const [loading, setLoading] = useState(true)
	const [failed, setFailed] = useState(false)
	const [selectedEdition, setSelectedEdition] = useState<number | null>(null)
	const request = useRef<AbortController | null>(null)
	const heading = useRef<HTMLHeadingElement>(null)
	const options = preview?.artworkOptions?.[role] ?? []
	const editions = preview?.matches.filter((match) => match.source === 'steamgriddb') ?? []
	const roleLabel = t(`metadata.fields.${role}`)

	useEffect(() => {
		const controller = new AbortController()
		request.current?.abort()
		request.current = controller
		setLoading(true)
		setFailed(false)
		setPreview(null)
		void previewGameMetadata(
			game.id,
			{
				overwrite: true,
				includeArtwork: true,
				includeDurations: false,
				includeCritic: false,
				reviewVersion: 2,
				artworkProvider: 'steamgriddb',
				artworkRoles: [role],
				...(selectedEdition ? { steamGridDbId: selectedEdition } : {}),
				...(validSteamAppId(game.steamAppId) ? { steamAppId: game.steamAppId } : {}),
			},
			controller.signal
		)
			.then((result) => {
				if (!controller.signal.aborted) setPreview(result)
			})
			.catch(() => {
				if (!controller.signal.aborted) setFailed(true)
			})
			.finally(() => {
				if (!controller.signal.aborted && request.current === controller) setLoading(false)
			})
		const focus = window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
		return () => {
			window.cancelAnimationFrame(focus)
			controller.abort()
		}
	}, [game.id, game.steamAppId, role, selectedEdition])

	const chooseEdition = (identity: MetadataIdentity) => {
		if (!identity.steamGridDbId || loading) return
		setLoading(true)
		setFailed(false)
		setPreview(null)
		setSelectedEdition(identity.steamGridDbId)
	}

	const notice = preview?.notices.includes('artworkSourceUnavailable')
		? t('metadata.artworkSourceUnavailable')
		: preview?.notices.includes('artworkUnavailable')
			? t('metadata.artworkUnavailable')
			: null
	return (
		<section className='gdb-editor-artwork-search' aria-busy={loading}>
			<div className='gdb-editor-artwork-search__head'>
				<div>
					<h4 ref={heading} tabIndex={-1}>
						{t('metadata.artworkAlternativesTitle', { role: roleLabel })}
					</h4>
					<p className='gdb-hint'>{t('metadata.artworkAlternativesHelp')}</p>
				</div>
				<button type='button' className='gdb-text-button' onClick={onReturn}>
					<CollectionIcon name='back' />
					{t('metadata.artworkReturn')}
				</button>
			</div>

			{loading && (
				<p className='gdb-hint' role='status' aria-live='polite'>
					{t('metadata.artworkSearching')}
				</p>
			)}
			{failed && (
				<p className='gdb-error' role='alert'>
					{t('metadata.artworkSearchFailed')}
				</p>
			)}
			{!loading && !failed && notice && (
				<p className='gdb-hint' role='status'>
					{notice}
				</p>
			)}
			{!loading && !failed && !notice && selectedEdition === null && editions.length > 1 && options.length === 0 && (
				<div className='gdb-editor-artwork-search__editions'>
					<p className='gdb-hint'>{t('metadata.chooseArtworkIdentity')}</p>
					{editions.map((identity) => (
						<button type='button' className='gdb-button' key={identity.url} onClick={() => chooseEdition(identity)}>
							<span>
								<b>{identity.name}</b>
								<small>{[`SteamGridDB #${identity.steamGridDbId}`, identity.releaseYear?.toString(), identity.platforms?.join(', ')].filter(Boolean).join(' · ')}</small>
							</span>
							<CollectionIcon name='arrow' />
						</button>
					))}
				</div>
			)}
			{!loading && !failed && options.length > 0 && (
				<GameArtworkAlternatives
					key={`${role}:${options.map((option) => option.assetId).join(',')}`}
					gameId={game.id}
					name={game.name}
					role={role}
					currentValue={currentValue}
					options={options}
					selectedAssetId={selectedAssetId}
					selectedLabel={selectedLabel}
					onUse={onUse}
					onDismiss={onDismiss}
				/>
			)}
			{!loading && !failed && !notice && options.length === 0 && (editions.length === 0 || selectedEdition !== null) && (
				<p className='gdb-hint' role='status'>
					{t(editions.length ? 'metadata.artworkNoAlternatives' : 'metadata.artworkNoResults')}
				</p>
			)}
		</section>
	)
}
