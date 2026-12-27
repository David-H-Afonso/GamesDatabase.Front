import { useRef, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { PlaylistGroup } from '@/models/api/Playlist'
import { savePlaylistGroup } from '@/services/PlaylistService/PlaylistGroupService'

const creating = 'new'

interface Props {
	label: string
	groups: PlaylistGroup[]
	value: number | null
	onChange: (groupId: number | null) => void
	onCreated?: (group: PlaylistGroup) => void
	disabled?: boolean
	selectRef?: Ref<HTMLSelectElement>
}
/** Chooses the folder of a playlist, and can make a new one without leaving. */
export const PlaylistFolderField = ({ label, groups, value, onChange, onCreated, disabled = false, selectRef }: Props) => {
	const { t } = useTranslation()
	const [made, setMade] = useState<PlaylistGroup[]>([])
	const [name, setName] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState(false)
	const pending = useRef(false)
	const options = [...groups, ...made.filter((group) => !groups.some((other) => other.id === group.id))]
	const create = async () => {
		if (!name?.trim() || pending.current) return
		pending.current = true
		setSaving(true)
		setError(false)
		try {
			const group = await savePlaylistGroup(name.trim())
			setMade((current) => [...current, group])
			onCreated?.(group)
			onChange(group.id)
			setName(null)
		} catch {
			setError(true)
		} finally {
			pending.current = false
			setSaving(false)
		}
	}
	return (
		<div className='playlist-folder-field'>
			<label>
				{label}
				<select
					ref={selectRef}
					aria-label={label}
					disabled={disabled || saving}
					value={name === null ? (value ?? '') : creating}
					onChange={(event) => {
						if (event.target.value === creating) return setName('')
						setName(null)
						onChange(event.target.value ? Number(event.target.value) : null)
					}}>
					<option value=''>{t('gallery.rules.noFolder')}</option>
					{options.map((group) => (
						<option key={group.id} value={group.id}>
							{group.name}
						</option>
					))}
					<option value={creating}>{t('gallery.rules.newFolder')}</option>
				</select>
			</label>
			{name !== null && (
				<div className='playlist-folder-field__new'>
					<input
						autoFocus
						aria-label={t('gallery.rules.newFolderName')}
						placeholder={t('gallery.rules.newFolderName')}
						maxLength={150}
						disabled={saving}
						value={name}
						onChange={(event) => setName(event.target.value)}
						onKeyDown={(event) => {
							// It lives inside other forms: Enter makes the folder, it does not send them.
							if (event.key !== 'Enter') return
							event.preventDefault()
							void create()
						}}
					/>
					<button type='button' className='gdb-button' disabled={saving || !name.trim()} onClick={() => void create()}>
						{t(saving ? 'common.saving' : 'gallery.rules.createFolder')}
					</button>
				</div>
			)}
			{error && (
				<p className='gdb-error' role='alert'>
					{t('playlists.groupSaveError')}
				</p>
			)}
		</div>
	)
}
