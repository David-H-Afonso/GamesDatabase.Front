import { useTranslation } from 'react-i18next'
import { UserAvatar } from '@/components/Collection/UserAvatar'
import { formatCollectionDate } from '@/utils/collectionFormatting'
import { useAppSelector, useAppDispatch } from '@/store/hooks'
import { selectRecentUsers } from '@/store/features/recentUsers/selector'
import { removeRecentUser } from '@/store/features/recentUsers/recentUsersSlice'
import './RecentUsersList.scss'

interface RecentUsersListProps {
	onUserSelect: (username: string, hasPassword: boolean) => void
}

export const RecentUsersList = ({ onUserSelect }: RecentUsersListProps) => {
	const { t, i18n } = useTranslation()
	const recentUsers = useAppSelector(selectRecentUsers)
	const dispatch = useAppDispatch()

	if (recentUsers.length === 0) {
		return null
	}

	const handleRemoveUser = (username: string, e: React.MouseEvent) => {
		e.stopPropagation()
		dispatch(removeRecentUser(username))
	}

	const formatLastLogin = (dateString: string): string => {
		const date = new Date(dateString)
		const now = new Date()
		const diffMs = now.getTime() - date.getTime()
		const minutes = Math.max(0, Math.floor(diffMs / 60000))
		const relative = new Intl.RelativeTimeFormat(i18n.resolvedLanguage, { numeric: 'auto' })

		if (minutes < 60) return relative.format(-minutes, 'minute')
		if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hour')
		if (minutes < 10080) return relative.format(-Math.floor(minutes / 1440), 'day')
		return formatCollectionDate(dateString, i18n.language)
	}

	return (
		<div className='recent-users'>
			<h3 className='recent-users__title'>{t('auth.recentTitle')}</h3>
			<div className='recent-users__list'>
				{recentUsers.map((user) => (
					<div key={user.username} className='recent-user-card' onClick={() => onUserSelect(user.username, user.hasPassword)}>
						<div className='recent-user-card__content'>
							<UserAvatar user={user} />
							<div className='recent-user-card__info'>
								<span className='recent-user-card__username'>{user.username}</span>
								<span className='recent-user-card__time'>{formatLastLogin(user.lastLogin)}</span>
							</div>
						</div>
						<button
							className='recent-user-card__remove'
							onClick={(e) => handleRemoveUser(user.username, e)}
							type='button'
							aria-label={t('auth.recentRemove', { username: user.username })}>
							<svg width='16' height='16' viewBox='0 0 16 16' fill='none' xmlns='http://www.w3.org/2000/svg'>
								<path d='M12 4L4 12M4 4L12 12' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
							</svg>
						</button>
					</div>
				))}
			</div>
		</div>
	)
}

export default RecentUsersList
