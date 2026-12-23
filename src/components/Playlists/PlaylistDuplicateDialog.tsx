import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import type { Playlist, PlaylistSummary } from '@/models/api/Playlist'
import { isCollectionConflict } from '@/services/CollectionService/collectionEvents'
import { duplicatePlaylist } from '@/services/PlaylistService/PlaylistService'

export function PlaylistDuplicateDialog({
	source,
	onClose,
	onCreated,
}: {
	source: Pick<PlaylistSummary, 'id' | 'name'>
	onClose: () => void
	onCreated: (copy: Playlist) => void
}) {
	const { t } = useTranslation()
	const formId = useId(),
		input = useRef<HTMLInputElement>(null),
		pending = useRef(false),
		mounted = useRef(false)
	const [name, setName] = useState(() => {
		const suggested = t('gallery.playlist.duplicateName', { name: source.name })
		return suggested.length <= 150 ? suggested : ''
	})
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState<'gallery.playlist.duplicateConflict' | 'gallery.common.saveError' | null>(null)
	useEffect(() => {
		mounted.current = true
		input.current?.select()
		return () => {
			mounted.current = false
		}
	}, [])
	const submit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (pending.current || !name.trim()) return
		pending.current = true
		setSaving(true)
		setError(null)
		try {
			const copy = await duplicatePlaylist(source.id, name.trim())
			if (mounted.current) onCreated(copy)
		} catch (failure) {
			if (mounted.current) setError(isCollectionConflict(failure) ? 'gallery.playlist.duplicateConflict' : 'gallery.common.saveError')
		} finally {
			pending.current = false
			if (mounted.current) setSaving(false)
		}
	}
	return (
		<CollectionSheet
			open
			title={t('gallery.playlist.duplicate')}
			subtitle={source.name}
			initialFocusRef={input}
			closeDisabled={saving}
			onClose={onClose}
			footer={
				<>
					<button type='button' className='gdb-button' disabled={saving} onClick={onClose}>
						{t('common.cancel')}
					</button>
					<button type='submit' form={formId} className='gdb-button gdb-button--primary' disabled={saving || !name.trim()}>
						<CollectionIcon name='copy' />
						{t(saving ? 'common.saving' : 'gallery.playlist.duplicate')}
					</button>
				</>
			}>
			<form id={formId} className='gdb-form' onSubmit={submit}>
				<label>
					{t('playlists.name')}
					<input ref={input} maxLength={150} value={name} onChange={(event) => setName(event.target.value)} disabled={saving} required />
				</label>
				<p className='gdb-hint'>{t('gallery.playlist.duplicateHelp')}</p>
				{error && (
					<p className='gdb-error' role='alert'>
						{t(error)}
					</p>
				)}
			</form>
		</CollectionSheet>
	)
}
