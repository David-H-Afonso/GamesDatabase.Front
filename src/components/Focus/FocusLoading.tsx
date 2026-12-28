import { useTranslation } from 'react-i18next'
import { FOCUS_GAME_LIMIT } from '@/utils/focusPlaylist'

/** Focus with its real layout while its list arrives. */
export const FocusLoading = () => {
	const { t } = useTranslation()
	return (
		<div className='focus-mode gdb-page'>
			<header className='focus-heading'>
				<h1>
					{t('gallery.nav.focus')}
					<span className='gdb-period'>.</span>
				</h1>
			</header>
			<div className='focus-stage focus-loading' role='status' aria-label={t('common.loading')}>
				<div className='focus-spotlight' />
				<div className='focus-queue'>
					<ol className='focus-queue__items'>
						{Array.from({ length: FOCUS_GAME_LIMIT }, (_, index) => (
							<li key={index}>
								<span className='focus-queue-card__cover' />
							</li>
						))}
					</ol>
				</div>
			</div>
		</div>
	)
}
