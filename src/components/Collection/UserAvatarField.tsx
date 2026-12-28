import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { avatarFromFile } from '@/utils/avatarImage'
import { UserAvatar } from './UserAvatar'

interface Props {
	user: { username: string; avatarUrl?: string | null; steamAvatarUrl?: string | null }
	disabled?: boolean
	/** The new photo as a data URL, or an empty text to remove it. */
	onChange: (avatarUrl: string) => void
}

export const UserAvatarField = ({ user, disabled, onChange }: Props) => {
	const { t } = useTranslation()
	const input = useRef<HTMLInputElement>(null)
	const [failed, setFailed] = useState(false)
	const read = async (file?: File) => {
		if (!file) return
		setFailed(false)
		try {
			onChange(await avatarFromFile(file))
		} catch {
			setFailed(true)
		}
	}
	return (
		<div className='gdb-avatar-field'>
			<UserAvatar user={user} size={72} />
			<div>
				<input
					ref={input}
					type='file'
					accept='image/*'
					hidden
					aria-label={t('avatar.choose')}
					onChange={(event) => {
						void read(event.target.files?.[0])
						event.target.value = ''
					}}
				/>
				<button type='button' className='gdb-button' disabled={disabled} onClick={() => input.current?.click()}>
					{t(user.avatarUrl ? 'avatar.change' : 'avatar.choose')}
				</button>
				{user.avatarUrl && (
					<button type='button' className='gdb-text-button' disabled={disabled} onClick={() => onChange('')}>
						{t('avatar.remove')}
					</button>
				)}
			</div>
			{failed && (
				<p className='gdb-error' role='alert'>
					{t('avatar.unreadable')}
				</p>
			)}
		</div>
	)
}
