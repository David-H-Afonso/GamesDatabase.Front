import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { userService } from '@/services/UserService/UserService'
import type { UserSession } from '@/models/api/User'
import { describeDevice } from '@/utils/describeDevice'
import { formatDate } from '@/utils/dateFormat/dateFormat'

type Notice = { text: string; ok: boolean }

/** Email, password and open sessions of the signed-in account. */
export const AccountAccess = ({ userId }: { userId: number }) => {
	const { t } = useTranslation()
	const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const [sessions, setSessions] = useState<UserSession[]>([])
	const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
	const [busy, setBusy] = useState(false)
	const [notice, setNotice] = useState<Notice | null>(null)

	const loadSessions = useCallback(async () => setSessions(await userService.getSessions()), [])

	const load = useCallback(async () => {
		setLoadState('loading')
		try {
			const [user] = await Promise.all([userService.getUserById(userId), loadSessions()])
			setEmail(user.email ?? '')
			setLoadState('ready')
		} catch {
			setLoadState('error')
		}
	}, [userId, loadSessions])

	useEffect(() => {
		void load()
	}, [load])

	const run = async (action: () => Promise<void>, success: string) => {
		setBusy(true)
		setNotice(null)
		try {
			await action()
			setNotice({ text: success, ok: true })
		} catch (error) {
			const message = error instanceof Error ? error.message : ''
			setNotice({
				text: /email already in use/i.test(message) ? t('accountAccess.emailTaken') : /invalid email/i.test(message) ? t('accountAccess.emailInvalid') : t('accountAccess.error'),
				ok: false,
			})
		} finally {
			setBusy(false)
		}
	}

	const saveEmail = (event: React.FormEvent) => {
		event.preventDefault()
		void run(() => userService.updateUser(userId, { email: email.trim() }), t('accountAccess.emailSaved'))
	}

	const savePassword = (event: React.FormEvent) => {
		event.preventDefault()
		void run(async () => {
			await userService.changePassword(userId, { newPassword: password.trim() })
			setPassword('')
			await loadSessions()
		}, t('accountAccess.passwordSaved'))
	}

	const closeSession = (session: UserSession) =>
		run(async () => {
			await userService.closeSession(session.id)
			await loadSessions()
		}, t('accountAccess.sessionClosed'))

	const closeOthers = () =>
		run(async () => {
			await userService.closeOtherSessions()
			await loadSessions()
		}, t('accountAccess.othersClosed'))

	const disabled = busy || loadState !== 'ready'

	return (
		<div className='admin-preferences__section'>
			<h2 className='admin-preferences__section-title'>{t('accountAccess.title')}</h2>

			{loadState === 'error' && (
				<div className='admin-preferences__read-error'>
					<p>{t('accountAccess.loadError')}</p>
					<button type='button' className='btn btn-secondary' onClick={() => void load()}>
						{t('accountAccess.reload')}
					</button>
				</div>
			)}

			<form className='admin-preferences__access-form' onSubmit={saveEmail}>
				<label htmlFor='account-email'>{t('accountAccess.email')}</label>
				<div className='admin-preferences__access-row'>
					<input id='account-email' type='email' maxLength={254} autoComplete='email' value={email} onChange={(event) => setEmail(event.target.value)} disabled={disabled} />
					<button type='submit' className='btn btn-secondary' disabled={disabled}>
						{t('accountAccess.saveEmail')}
					</button>
				</div>
				<small>{t('accountAccess.emailHint')}</small>
			</form>

			<form className='admin-preferences__access-form' onSubmit={savePassword}>
				<label htmlFor='account-password'>{t('accountAccess.newPassword')}</label>
				<div className='admin-preferences__access-row'>
					<input id='account-password' type='password' autoComplete='new-password' value={password} onChange={(event) => setPassword(event.target.value)} disabled={disabled} />
					<button type='submit' className='btn btn-secondary' disabled={disabled || !password.trim()}>
						{t('accountAccess.savePassword')}
					</button>
				</div>
				<small>{t('accountAccess.passwordHint')}</small>
			</form>

			{notice && (
				<div role={notice.ok ? 'status' : 'alert'} className={`admin-preferences__message admin-preferences__message--${notice.ok ? 'success' : 'error'}`}>
					{notice.text}
				</div>
			)}

			{loadState === 'ready' && (
				<>
					<h3 className='admin-preferences__sessions-title'>{t('accountAccess.sessions')}</h3>
					<ul className='admin-preferences__sessions'>
						{sessions.map((session) => (
							<li key={session.id}>
								<div>
									<strong>{describeDevice(session.device) ?? t('accountAccess.unknownDevice')}</strong>
									<span>{t('accountAccess.sessionDates', { started: formatDate(session.startedAt), used: formatDate(session.lastUsedAt) })}</span>
								</div>
								{session.isCurrent ? (
									<span className='badge badge-info'>{t('accountAccess.current')}</span>
								) : (
									<button type='button' className='btn btn-small btn-secondary' onClick={() => void closeSession(session)} disabled={busy}>
										{t('accountAccess.close')}
									</button>
								)}
							</li>
						))}
					</ul>
					{sessions.some((session) => !session.isCurrent) && (
						<button type='button' className='btn btn-secondary' onClick={() => void closeOthers()} disabled={busy}>
							{t('accountAccess.closeOthers')}
						</button>
					)}
				</>
			)}
		</div>
	)
}
