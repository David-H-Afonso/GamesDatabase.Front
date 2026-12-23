import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Game } from '@/models/api/Game'
import { useAppSelector } from '@/store/hooks'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { EditableMultiSelect } from '@/components/elements/EditableMultiSelect/EditableMultiSelect'
import { formatToLocaleDate, getMetacriticColor } from '@/utils'
import { formatCollectionNumber } from '@/utils/collectionFormatting'
import { getCriticScoreUrl, resolveEffectiveProvider, type CriticProvider } from '@/helpers/criticScoreHelper'
import './GameMenu.scss'

interface GameMenuProps {
	game: Game
	statusId: number
	platformId: number | string
	saving: boolean
	editable: boolean
	notice?: ReactNode
	onUpdate: (field: string, value: number | undefined) => void
	onUpdatePlayWith: (ids: number[]) => void | Promise<unknown>
	onOpen: () => void
	onAutoFill?: () => void
}

/** Quick options of one game, shared by the card and cover views. */
export const GameMenu = ({ game, statusId, platformId, saving, editable, notice, onUpdate, onUpdatePlayWith, onOpen, onAutoFill }: GameMenuProps) => {
	const { t, i18n } = useTranslation()
	const statuses = useAppSelector((state) => state.gameStatus.activeStatuses)
	const platforms = useAppSelector((state) => (state.gamePlatform.platforms.length ? state.gamePlatform.platforms : state.gamePlatform.activePlatforms))
	const playWith = useAppSelector((state) => state.gamePlayWith.playWithOptions)
	const user = useAppSelector((state) => state.auth.user)
	const provider = resolveEffectiveProvider(game.criticProvider as CriticProvider | undefined, (user?.scoreProvider ?? 'Metacritic') as CriticProvider)
	const keyStoreUrl = game.keyStoreUrl && /^https?:\/\//i.test(game.keyStoreUrl) ? game.keyStoreUrl : undefined
	return (
		<div className='gdb-game-menu'>
			<p className='gdb-game-menu__name'>{game.name}</p>
			{notice}
			<div className='gdb-game-menu__fields'>
				<label>
					{t('game.details.fieldStatus')}
					<select value={statusId} disabled={!editable || saving} onChange={(event) => onUpdate('statusId', Number(event.target.value))}>
						{!statuses.some((value) => value.id === game.statusId) && <option value={game.statusId}>{game.statusName}</option>}
						{statuses.map((value) => (
							<option key={value.id} value={value.id}>
								{value.name}
							</option>
						))}
					</select>
				</label>
				<label>
					{t('game.details.fieldPlatform')}
					<select value={platformId} disabled={!editable || saving} onChange={(event) => onUpdate('platformId', event.target.value ? Number(event.target.value) : undefined)}>
						<option value=''>{t('game.card.na')}</option>
						{platforms.map((value) => (
							<option key={value.id} value={value.id}>
								{value.name}
							</option>
						))}
					</select>
				</label>
				{playWith.length > 0 && (
					<EditableMultiSelect
						label={t('game.details.fieldPlayWith')}
						options={playWith}
						values={game.playWithIds ?? []}
						fallbackNames={game.playWithNames}
						saveKey={`playWith-${game.id}`}
						disabled={!editable}
						onChange={onUpdatePlayWith}
					/>
				)}
			</div>
			<dl className='gdb-game-menu__facts'>
				<div className='game-card-score' role='group' aria-label={game.score != null ? t('game.card.scoreDisplay', { score: game.score }) : t('game.card.scoreEmpty')}>
					<dt>
						<CollectionIcon name='statistics' />
						{t('game.details.fieldScore')}
					</dt>
					<dd className='game-card-score-value'>{game.score == null ? '' : `${game.score} / 10`}</dd>
				</div>
				{game.critic != null && (
					<div>
						<dt>{t('home.columns.critic')}</dt>
						<dd>
							<button
								type='button'
								onClick={() => window.open(getCriticScoreUrl(game.name, provider), '_blank', 'noopener,noreferrer')}
								title={t('game.card.searchOn', { provider })}
								style={user?.useScoreColors ? { color: getMetacriticColor(game.critic) } : undefined}>
								{provider} · {game.critic}/100
							</button>
						</dd>
					</div>
				)}
				<div>
					<dt>{t('game.details.fieldCompletion')}</dt>
					<dd>{game.completion == null ? '-' : `${formatCollectionNumber(game.completion, i18n.language)} h`}</dd>
				</div>
				<div>
					<dt>{t('game.details.fieldReleased')}</dt>
					<dd>{formatToLocaleDate(game.released) || t('game.card.na')}</dd>
				</div>
			</dl>
			{user?.showPriceComparisonIcon && game.isCheaperByKey != null && (
				<p className='gdb-game-menu__price'>
					{t(game.isCheaperByKey ? 'game.card.cheaperByKey' : 'game.card.cheaperInStore')}
					{keyStoreUrl && (
						<a href={keyStoreUrl} target='_blank' rel='noopener noreferrer'>
							{t('game.details.fieldKeyUrl')}
						</a>
					)}
				</p>
			)}
			<div className='gdb-game-menu__actions'>
				<button type='button' onClick={onOpen}>
					{t('gallery.detail.open')}
				</button>
				{onAutoFill && (
					<button type='button' onClick={onAutoFill}>
						{t('metadata.action')}
					</button>
				)}
			</div>
		</div>
	)
}
