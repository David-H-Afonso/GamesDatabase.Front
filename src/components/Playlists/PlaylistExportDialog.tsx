import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/elements'
import { CollectionSegmentedControl } from '@/components/Collection/CollectionSegmentedControl'
import { exportPlaylist } from '@/services/PlaylistService/PlaylistService'

export const PlaylistExportDialog = ({ playlist, onClose }: { playlist: { id: number; name: string }; onClose: () => void }) => {
	const { t } = useTranslation()
	const [reference, setReference] = useState<'id' | 'name'>('id')
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState(false)
	const download = async () => {
		if (saving) return
		setSaving(true)
		setError(false)
		try {
			const transfer = await exportPlaylist(playlist.id, reference)
			const url = URL.createObjectURL(new Blob([JSON.stringify(transfer, null, 2)], { type: 'application/json' }))
			const anchor = document.createElement('a')
			anchor.href = url
			anchor.download = `${playlist.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
			anchor.click()
			URL.revokeObjectURL(url)
			onClose()
		} catch {
			setError(true)
		} finally {
			setSaving(false)
		}
	}
	return (
		<Modal isOpen onClose={onClose} closeDisabled={saving} title={t('playlists.export')} maxWidth='460px'>
			<div className='playlist-import'>
				<strong>{playlist.name}</strong>
				<CollectionSegmentedControl
					label={t('playlists.exportReference')}
					value={reference}
					disabled={saving}
					options={[
						{ value: 'id', label: t('playlists.byId') },
						{ value: 'name', label: t('playlists.byName') },
					]}
					onChange={setReference}
				/>
				<p>{t(reference === 'id' ? 'gallery.playlist.exportByIdHelp' : 'gallery.playlist.exportByNameHelp')}</p>
				{error && (
					<p className='gdb-error' role='alert'>
						{t('playlists.transferError')}
					</p>
				)}
				<div className='playlist-form__actions'>
					<button type='button' className='gdb-button' disabled={saving} onClick={onClose}>
						{t('common.cancel')}
					</button>
					<button type='button' className='gdb-button gdb-button--primary' disabled={saving} onClick={() => void download()}>
						{t(saving ? 'common.loading' : 'gallery.playlist.download')}
					</button>
				</div>
			</div>
		</Modal>
	)
}
