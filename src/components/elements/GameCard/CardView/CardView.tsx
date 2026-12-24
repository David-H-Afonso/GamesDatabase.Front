import { memo, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game } from '@/models/api/Game'
import { GameArtwork } from '@/components/Collection/GameArtwork'
import { GameTitle } from '@/components/Collection/GameTitle'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { SampleBadge } from '@/components/Collection/SampleBadge'
import { isGameCompleted, completionLabelKey, isGameFullyCompleted } from '@/utils'
import { effectivePlaytime, formatCollectionNumber, playtimeSourceKey } from '@/utils/collectionFormatting'
import './CardView.scss'
import { CollectionMenu } from '@/components/Collection/CollectionMenu'
import { GameMenu } from '../GameMenu/GameMenu'
import { SavingNotice } from '@/components/elements/SavingNotice/SavingNotice'
import { SaveFailure } from '@/components/elements/SaveFailure/SaveFailure'

interface CardViewProps {
	game: Game
	openDetails: (game: Game) => void
	onAutoFill?: () => void
	onFieldUpdate?: (gameId: number, field: string, value: number | number[] | boolean | undefined) => Promise<void>
	playWithColors: (string | undefined)[]
	gameStatusColor: string | undefined
	platformColor: string | undefined
	isSelected?: boolean
	onSelect?: (gameId: number, isSelected: boolean) => void
	deselectAll?: () => void
	index?: number
	playlistControls?: ReactNode
	hideSelection?: boolean
}

const CardView = ({ game, openDetails, onAutoFill, onFieldUpdate, gameStatusColor, isSelected = false, onSelect, index, playlistControls, hideSelection }: CardViewProps) => {
	const { t, i18n } = useTranslation(),
		[saving, setSaving] = useState(false),
		[failure, setFailure] = useState<{ field: string; value: number | number[] | boolean | undefined; error: unknown } | null>(null)
	const minutes = effectivePlaytime(game)
	const hours = (value: number | null | undefined) => (value == null ? '—' : `${formatCollectionNumber(value, i18n.language)} h`)
	const update = async (field: string, value: number | number[] | boolean | undefined) => {
		if (saving || !onFieldUpdate) return
		setSaving(true)
		setFailure(null)
		try {
			await onFieldUpdate(game.id, field, value)
		} catch (error) {
			setFailure({ field, value, error })
		} finally {
			setSaving(false)
		}
	}
	// A rejected choice stays selected until it is saved or changed.
	const chosen = (field: string, saved: number | string) => (failure?.field === field ? ((failure.value as number | undefined) ?? '') : saved)
	const failureNotice = failure && (
		<SaveFailure
			error={failure.error}
			disabled={saving}
			onRetry={() => {
				void update(failure.field, failure.value)
			}}
		/>
	)
	return (
		<article className={`game-card-view-container ${isSelected ? 'is-selected' : ''}`} aria-label={game.name}>
			<div className='game-card-header'>
				<GameTitle
					name={game.name}
					tooltip='hold'
					className='gdb-card-art gdb-image-open'
					ariaLabel={t('gallery.home.openGame', { name: game.name })}
					onOpen={() => openDetails(game)}>
					<GameArtwork game={game} role='hero' className='game-card-cover' eager={index != null && index < 4} />
					<span className='gdb-art-hover'>{t('gallery.detail.open')}</span>
				</GameTitle>
				{!hideSelection && (
					<input
						type='checkbox'
						checked={isSelected}
						onChange={(event) => onSelect?.(game.id, event.target.checked)}
						className='game-card-view-container__checkbox'
						aria-label={t('game.card.selectGame', { name: game.name })}
					/>
				)}
				<button
					type='button'
					className={`game-card-favorite-toggle ${game.favorite ? 'is-active' : ''}`}
					aria-pressed={game.favorite}
					aria-label={t(game.favorite ? 'game.card.removeFavorite' : 'game.card.markFavorite')}
					disabled={saving}
					onClick={() => {
						void update('favorite', !game.favorite)
					}}>
					<CollectionIcon name='star' />
				</button>
				{game.platformName?.trim() && <span className='gdb-card-platform'>{game.platformName}</span>}
				{isGameCompleted(game) && (
					<span className='game-card-perfect-badge gdb-completion-badge' data-completion={isGameFullyCompleted(game) ? 'full' : 'completed'}>
						{t(completionLabelKey(game))}
					</span>
				)}
				{playlistControls}
			</div>
			<div className='gdb-card-caption'>
				{failure?.field === 'favorite' && failureNotice}
				{saving && <SavingNotice />}
				<h3 className='game-card-title'>
					<GameTitle name={game.name} onOpen={() => openDetails(game)} />
				</h3>
				<div className='gdb-card-meta'>
					<span className='gdb-card-status' style={{ '--gdb-status-color': gameStatusColor } as CSSProperties}>
						<i />
						{game.statusName}
					</span>
					<SampleBadge game={game} />
					{game.grade != null && (
						<span className='game-card-score--grade'>
							<small>{t('gallery.library.rowGrade')}</small>
							<b>{game.grade}</b>
							<small>/100</small>
						</span>
					)}
				</div>
				<div className='gdb-card-times'>
					<span title={t(playtimeSourceKey(game))}>
						<CollectionIcon name='clock' />
						{hours(minutes == null ? null : minutes / 60)} <small>{t('gallery.labels.played')}</small>
					</span>
					<span>
						{hours(game.story)} <small>{t('gallery.labels.story')}</small>
					</span>
				</div>
				<CollectionMenu label={t('gallery.detail.gameOptions')} className='gdb-card-tools' panelClassName='gdb-card-tools-panel' width={300}>
					{(close) => (
						<GameMenu
							game={game}
							statusId={chosen('statusId', game.statusId) as number}
							platformId={chosen('platformId', game.platformId ?? '')}
							saving={saving}
							editable={Boolean(onFieldUpdate)}
							notice={failure?.field !== 'favorite' && failureNotice}
							onUpdate={(field, value) => {
								void update(field, value)
							}}
							onUpdatePlayWith={(ids) => onFieldUpdate?.(game.id, 'playWithIds', ids)}
							onOpen={() => {
								close()
								openDetails(game)
							}}
							onAutoFill={
								onAutoFill &&
								(() => {
									close()
									onAutoFill()
								})
							}
						/>
					)}
				</CollectionMenu>
			</div>
		</article>
	)
}

export default memo(CardView)
