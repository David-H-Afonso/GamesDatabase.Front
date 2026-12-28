import { useTranslation } from 'react-i18next'
import { MenuGroup } from '@/components/Collection/MenuGroup'
import { CollectionIcon, type CollectionIconName } from '@/components/Collection/CollectionIcon'
import type { PlaylistSummary } from '@/models/api/Playlist'

export type PlaylistTarget = Pick<PlaylistSummary, 'id' | 'name' | 'pinned' | 'groupId'>
/** What can be done with a playlist, whether it is open or only listed. */
export interface PlaylistActionHandlers {
	onLibrary?: (playlist: PlaylistTarget) => void
	onPin?: (playlist: PlaylistTarget) => void
	onEdit?: (playlist: PlaylistTarget) => void
	onDuplicate?: (playlist: PlaylistTarget) => void
	onMove?: (playlist: PlaylistTarget) => void
	onExport?: (playlist: PlaylistTarget) => void
	onDelete?: (playlist: PlaylistTarget) => void
}
interface Props extends PlaylistActionHandlers {
	playlist: PlaylistTarget
	close: () => void
	/** Only where the lists are in the order of the user. */
	order?: { onMoveUp?: () => void; onMoveDown?: () => void }
}
/** The same menu on the page and in the sidebar, so nothing is available in only one of them. */
export const PlaylistActions = ({ playlist, close, order, onLibrary, onPin, onEdit, onDuplicate, onMove, onExport, onDelete }: Props) => {
	const { t } = useTranslation()
	const action = (icon: CollectionIconName, label: string, run?: () => void, options: { disabled?: boolean; danger?: boolean } = {}) => (
		<button
			type='button'
			className={options.danger ? 'gdb-menu-danger' : undefined}
			disabled={options.disabled}
			onClick={() => {
				close()
				run?.()
			}}>
			<CollectionIcon name={icon} />
			{label}
		</button>
	)
	const duplicate = onDuplicate && action('copy', t('gallery.playlist.duplicate'), () => onDuplicate(playlist)),
		exportFile = onExport && action('download', t('playlists.export'), () => onExport(playlist))
	return (
		<>
			{onLibrary && action('library', t('gallery.library.seePlaylist'), () => onLibrary(playlist))}
			{onPin && action('pin', t(playlist.pinned ? 'gallery.playlist.unpin' : 'gallery.playlist.pin'), () => onPin(playlist))}
			{onEdit && action('edit', t('gallery.playlist.edit'), () => onEdit(playlist))}
			{order ? (
				<>
					<MenuGroup id='place' icon='folder' label={t('gallery.playlist.place')}>
						{onMove && action('folder', t('gallery.playlist.move'), () => onMove(playlist))}
						{action('up', t('common.moveUp'), order.onMoveUp, { disabled: !order.onMoveUp })}
						{action('down', t('common.moveDown'), order.onMoveDown, { disabled: !order.onMoveDown })}
					</MenuGroup>
					{(onDuplicate || onExport) && (
						<MenuGroup id='copy' icon='copy' label={t('gallery.playlist.copyOrExport')}>
							{duplicate}
							{exportFile}
						</MenuGroup>
					)}
				</>
			) : (
				<>
					{duplicate}
					{onMove && action('folder', t('gallery.playlist.move'), () => onMove(playlist))}
					{exportFile}
				</>
			)}
			{onDelete && action('trash', t('common.delete'), () => onDelete(playlist), { danger: true })}
		</>
	)
}
