import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/elements'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { GameArtwork } from '@/components/Collection/GameArtwork'
import type { Game } from '@/models/api/Game'
import type { Playlist, PlaylistFit } from '@/models/api/Playlist'
import type { AddPlaylistItemOptions } from '@/services/PlaylistService/PlaylistService'
import { conditionSets } from '@/utils/playlistConditions'
import { describeConditionList, type RuleCatalogs } from '@/utils/playlistRules'

interface Props {
	game: Game
	playlist: Playlist
	fit: PlaylistFit
	catalogs: RuleCatalogs
	saving: boolean
	error: boolean
	onAdd: (options: AddPlaylistItemOptions) => void
	onEditRules: () => void
	onClose: () => void
}
/** A game that an automatic playlist would not take by itself: says why and what can be done about it. */
export const PlaylistFitDialog = ({ game, playlist, fit, catalogs, saving, error, onAdd, onEditRules, onClose }: Props) => {
	const { t } = useTranslation()
	const statuses = (catalogs.statuses ?? []).filter((status) => fit.statusIds.includes(status.id))
	const [statusId, setStatusId] = useState<number | null>(statuses.length === 1 ? statuses[0].id : null)
	// With several sets of conditions, the one that the game is closest to explains it best.
	const sets = playlist.rules ? conditionSets(playlist.rules) : []
	const closest = fit.unmet.reduce((best, unmet, index) => (unmet.length < fit.unmet[best].length ? index : best), 0)
	const conditions = sets[closest] ? describeConditionList(sets[closest], t, catalogs, fit.unmet[closest]) : []
	return (
		<Modal isOpen onClose={onClose} closeDisabled={saving} title={t('gallery.fit.title')} maxWidth='520px'>
			<div className='playlist-fit'>
				<div className='playlist-fit__game'>
					<span className='gdb-mini-cover'>
						<GameArtwork game={game} decorative />
					</span>
					<div>
						<h3>{game.name}</h3>
						<p>{t('gallery.fit.intro', { playlist: playlist.name })}</p>
					</div>
				</div>
				{conditions.length > 0 && (
					<ul className='playlist-fit__conditions'>
						{conditions.map(({ text, unmet }) => (
							<li key={text} data-unmet={unmet || undefined}>
								<CollectionIcon name={unmet ? 'close' : 'check'} />
								<span>
									{text}
									<span className='sr-only'> · {t(unmet ? 'gallery.fit.unmet' : 'gallery.fit.met')}</span>
								</span>
							</li>
						))}
					</ul>
				)}
				{error && (
					<p className='gdb-error' role='alert'>
						{t('gallery.common.saveError')}
					</p>
				)}
				<button type='button' className='gdb-button gdb-button--primary' disabled={saving} onClick={() => onAdd({ alwaysInclude: true })}>
					{t(saving ? 'common.saving' : 'gallery.fit.addAnyway')}
				</button>
				<p className='gdb-hint'>{t('gallery.fit.addAnywayHelp')}</p>
				{statuses.length > 0 && (
					<div className='gdb-form playlist-fit__status'>
						<label>
							{t('gallery.fit.changeStatus', { status: game.statusName ?? '' })}
							<select value={statusId ?? ''} disabled={saving} onChange={(event) => setStatusId(event.target.value ? Number(event.target.value) : null)}>
								<option value=''>{t('gallery.fit.chooseStatus')}</option>
								{statuses.map((status) => (
									<option key={status.id} value={status.id}>
										{status.name}
									</option>
								))}
							</select>
						</label>
						<button type='button' className='gdb-button' disabled={saving || statusId === null} onClick={() => statusId !== null && onAdd({ statusId })}>
							{t('gallery.fit.changeAndAdd')}
						</button>
					</div>
				)}
				<button type='button' className='gdb-text-button' disabled={saving} onClick={onEditRules}>
					<CollectionIcon name='filter' />
					{t('gallery.fit.editRules')}
				</button>
			</div>
		</Modal>
	)
}
