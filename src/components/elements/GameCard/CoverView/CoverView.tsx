import type { Game } from '@/models/api/Game'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { GameArtwork } from '@/components/Collection/GameArtwork'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { GameTitle } from '@/components/Collection/GameTitle'
import { SampleBadge } from '@/components/Collection/SampleBadge'
import { isGameCompleted, isGameFullyCompleted, completionLabelKey, completionTitleKey } from '@/utils/gameCompletion'
import { GameMenu } from '../GameMenu/GameMenu'
import { SavingNotice } from '@/components/elements/SavingNotice/SavingNotice'
import { SaveFailure } from '@/components/elements/SaveFailure/SaveFailure'
import './CoverView.scss'

interface CoverViewProps {
	game: Game
	openDetails: (game: Game) => void
	onAutoFill?: () => void
	isSelected?: boolean
	onSelect?: (gameId: number, isSelected: boolean) => void
	index?: number
	gameStatusColor?: string
	playWithColors?: (string | undefined)[]
	onFieldUpdate?: (gameId: number, field: string, value: number | number[] | boolean | undefined) => Promise<void>
	hideSelection?: boolean
}

const CoverView = ({ game, openDetails, onAutoFill, isSelected = false, onSelect, index = 0, gameStatusColor, onFieldUpdate, hideSelection = false }: CoverViewProps) => {
	const { t } = useTranslation()
	const [editor, setEditor] = useState<'options' | 'status' | null>(null)
	const [saving, setSaving] = useState(false),
		[failure, setFailure] = useState<{ field: string; value: number | number[] | boolean; closeAfter: boolean; error: unknown } | null>(null)
	const cover = useRef<HTMLElement>(null),
		panel = useRef<HTMLDivElement>(null),
		opener = useRef<HTMLButtonElement | null>(null)
	const statuses = useAppSelector((state) => state.gameStatus.activeStatuses)
	const edit = (value: typeof editor, event: MouseEvent<HTMLButtonElement>) => {
		opener.current = event.currentTarget
		setEditor((current) => (current === value ? null : value))
	}
	const close = () => {
		setEditor(null)
		if (opener.current?.isConnected) opener.current.focus({ preventScroll: true })
	}
	// Keep the menu on screen: cards at the right or bottom edge would otherwise open it outside.
	useLayoutEffect(() => {
		const menu = panel.current
		if (!editor || !menu || getComputedStyle(menu).position === 'fixed') return
		const fit = () => {
			menu.classList.remove('is-above')
			menu.style.translate = ''
			const below = menu.getBoundingClientRect()
			const top = cover.current?.getBoundingClientRect().bottom ?? 0
			const hidden = below.bottom - (window.innerHeight - 12)
			const above = hidden > 0 && top - 62 >= below.height
			menu.classList.toggle('is-above', above)
			const overflow = Math.max(0, below.right - (document.documentElement.clientWidth - 12))
			// With no room on either side it climbs over the cover instead of leaving the screen.
			const climb = above ? 0 : Math.max(0, Math.min(hidden, below.top - 12))
			if (overflow > 0 || climb > 0) menu.style.translate = `${-overflow}px ${-climb}px`
		}
		fit()
		// Opening one part of the menu changes its height.
		if (typeof ResizeObserver === 'undefined') return
		const observer = new ResizeObserver(fit)
		observer.observe(menu)
		return () => observer.disconnect()
	}, [editor])
	useEffect(() => {
		if (!editor) return
		panel.current?.querySelector<HTMLElement>('button[aria-pressed="true"], button, input, select')?.focus({ preventScroll: true })
		const outside = (event: PointerEvent) => {
			if (!cover.current?.contains(event.target as Node)) setEditor(null)
		}
		document.addEventListener('pointerdown', outside)
		return () => document.removeEventListener('pointerdown', outside)
	}, [editor])
	const update = async (field: string, value: number | number[] | boolean, closeAfter = false) => {
		if (saving || !onFieldUpdate) return
		setSaving(true)
		setFailure(null)
		try {
			await onFieldUpdate(game.id, field, value)
			if (closeAfter) close()
		} catch (error) {
			setFailure({ field, value, closeAfter, error })
		} finally {
			setSaving(false)
		}
	}
	const chosenStatusId = failure?.field === 'statusId' ? failure.value : game.statusId
	const failureNotice = failure && (
		<SaveFailure
			error={failure.error}
			disabled={saving}
			onRetry={() => {
				void update(failure.field, failure.value, failure.closeAfter)
			}}
		/>
	)
	return (
		<article
			ref={cover}
			className={`game-cover-view ${isSelected ? 'is-selected' : ''}`}
			aria-label={game.name}
			onBlur={(event) => {
				if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setEditor(null)
			}}>
			{!hideSelection && (
				<label className='game-cover-view__select'>
					<input type='checkbox' checked={isSelected} onChange={(event) => onSelect?.(game.id, event.target.checked)} aria-label={t('game.card.selectGame', { name: game.name })} />
				</label>
			)}
			<div className='game-cover-view__art-frame'>
				<GameTitle
					name={game.name}
					tooltip='hold'
					className='game-cover-view__open-art gdb-image-open'
					onOpen={() => openDetails(game)}
					ariaLabel={t('gallery.home.openGame', { name: game.name })}>
					<GameArtwork game={game} role='cover' className='game-cover-view__art' eager={index < 8} />
					<span className='gdb-art-hover'>{t('gallery.detail.open')}</span>
				</GameTitle>
				<button
					type='button'
					className={`game-cover-view__favorite ${game.favorite ? 'is-active' : ''}`}
					aria-pressed={game.favorite}
					aria-label={t(game.favorite ? 'game.card.removeFavorite' : 'game.card.markFavorite')}
					disabled={!onFieldUpdate || saving}
					onClick={() => {
						void update('favorite', !game.favorite)
					}}>
					<CollectionIcon name='star' />
				</button>
				{isGameCompleted(game) && (
					<span className='game-cover-view__badge gdb-completion-badge' data-completion={isGameFullyCompleted(game) ? 'full' : 'completed'} title={t(completionTitleKey(game))}>
						{t(completionLabelKey(game))}
					</span>
				)}
			</div>
			<footer className='game-cover-view__meta'>
				<h3>
					<GameTitle name={game.name} onOpen={() => openDetails(game)} />
				</h3>
				<SampleBadge game={game} />
				<div className='game-cover-view__meta-line'>
					{game.platformName && <span title={game.platformName}>{game.platformName}</span>}
					{game.statusName && (
						<button
							type='button'
							className='game-cover-view__status'
							style={{ '--gdb-status-color': gameStatusColor || '#81958c' } as CSSProperties}
							onClick={(event) => edit('status', event)}
							disabled={!onFieldUpdate}
							title={game.statusName}
							aria-expanded={editor === 'status'}>
							<i aria-hidden='true' />
							<span className='game-cover-view__status-label'>{game.statusName}</span>
						</button>
					)}
				</div>
				{onFieldUpdate && (
					<button
						type='button'
						className='game-cover-view__options-trigger'
						aria-label={t('gallery.detail.gameOptions')}
						aria-expanded={editor !== null}
						onClick={(event) => edit('options', event)}>
						<CollectionIcon name='more' />
					</button>
				)}
			</footer>
			{!editor && failureNotice}
			{saving && <SavingNotice />}
			{editor && (
				<div
					ref={panel}
					className='game-cover-view__quick-editor'
					role='dialog'
					aria-label={t('gallery.detail.gameOptions')}
					onKeyDown={(event) => {
						if (event.key === 'Escape') {
							event.preventDefault()
							event.stopPropagation()
							close()
						}
					}}>
					<div className='game-cover-view__editor-head'>
						<strong>{t(editor === 'status' ? 'game.details.fieldStatus' : 'gallery.detail.gameOptions')}</strong>
						<button type='button' aria-label={t('common.close')} onClick={close}>
							<CollectionIcon name='close' />
						</button>
					</div>
					{failureNotice}
					{editor === 'options' ? (
						<GameMenu
							game={game}
							statusId={chosenStatusId as number}
							platformId={failure?.field === 'platformId' ? (failure.value as number) : (game.platformId ?? '')}
							saving={saving}
							editable={Boolean(onFieldUpdate)}
							onUpdate={(field, value) => {
								void update(field, value as number)
							}}
							onUpdatePlayWith={(ids) => onFieldUpdate?.(game.id, 'playWithIds', ids)}
							onOpen={() => {
								setEditor(null)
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
					) : (
						statuses.map((status) => (
							<button
								key={status.id}
								type='button'
								aria-pressed={chosenStatusId === status.id}
								disabled={saving}
								onClick={() => {
									void update('statusId', status.id, true)
								}}>
								<i style={{ background: status.color }} />
								{status.name}
							</button>
						))
					)}
				</div>
			)}
		</article>
	)
}

export default CoverView
