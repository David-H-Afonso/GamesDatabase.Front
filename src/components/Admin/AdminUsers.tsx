import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { UserAvatar } from '@/components/Collection/UserAvatar'
import { UserAvatarField } from '@/components/Collection/UserAvatarField'
import { userService } from '@/services/UserService'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { selectCurrentUser } from '@/store/features/auth/selector'
import { fetchUserPreferences } from '@/store/features/auth/authSlice'
import { useAccountLanguage } from '@/providers/accountLanguageContext'
import { formatCollectionDate } from '@/utils/collectionFormatting'
import type { User, UserLanguage, UserRole } from '@/models/api/User'
import './AdminUsers.scss'

interface Draft {
	username: string
	email: string
	password: string
	role: UserRole
	tutorialEnabled: boolean
	preferredLanguage: UserLanguage | ''
	avatarUrl: string
}

const emptyDraft = (language: UserLanguage): Draft => ({
	username: '',
	email: '',
	password: '',
	role: 'Standard',
	tutorialEnabled: true,
	preferredLanguage: language,
	avatarUrl: '',
})
const draftOf = (user: User): Draft => ({
	username: user.username,
	email: user.email ?? '',
	password: '',
	role: user.role,
	tutorialEnabled: user.tutorialEnabled ?? false,
	preferredLanguage: user.preferredLanguage ?? '',
	avatarUrl: user.avatarUrl ?? '',
})

/** What the API refuses, in the words of the screen. */
const problems: [RegExp, string][] = [
	[/username already exists/i, 'admin.users.usernameTaken'],
	[/username required/i, 'admin.users.usernameRequired'],
	[/email already in use/i, 'accountAccess.emailTaken'],
	[/invalid email/i, 'accountAccess.emailInvalid'],
	[/invalid avatar/i, 'avatar.unreadable'],
	[/at least one admin|last admin/i, 'admin.users.lastAdmin'],
]

export const AdminUsers = () => {
	const { t, i18n } = useTranslation()
	const dispatch = useAppDispatch()
	const accountLanguage = useAccountLanguage()
	const currentUser = useAppSelector(selectCurrentUser)

	const [users, setUsers] = useState<User[]>()
	const [loadFailed, setLoadFailed] = useState(false)
	const [search, setSearch] = useState('')
	const [editing, setEditing] = useState<User | 'new' | null>(null)
	const [draft, setDraft] = useState<Draft>(() => emptyDraft('en'))
	const [removingPassword, setRemovingPassword] = useState(false)
	const [deleting, setDeleting] = useState(false)
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string>()
	const [notice, setNotice] = useState<string>()
	const nameInput = useRef<HTMLInputElement>(null)

	const edited = editing === 'new' ? null : editing
	const change = (values: Partial<Draft>) => setDraft((current) => ({ ...current, ...values }))

	const load = useCallback(async () => {
		setLoadFailed(false)
		try {
			setUsers(await userService.getAllUsers())
		} catch {
			setLoadFailed(true)
		}
	}, [])
	useEffect(() => {
		void load()
	}, [load])

	const open = (user: User | 'new') => {
		setDraft(user === 'new' ? emptyDraft(i18n.resolvedLanguage?.startsWith('es') ? 'es' : 'en') : draftOf(user))
		setEditing(user)
		setError(undefined)
		setNotice(undefined)
		setDeleting(false)
		setRemovingPassword(false)
	}

	const run = async (action: () => Promise<unknown>, done: string) => {
		setBusy(true)
		setError(undefined)
		try {
			await action()
			await load()
			setEditing(null)
			setNotice(done)
		} catch (cause) {
			const message = cause instanceof Error ? cause.message : ''
			setError(t(problems.find(([pattern]) => pattern.test(message))?.[1] ?? 'admin.users.saveError'))
		} finally {
			setBusy(false)
		}
	}

	const save = (event: React.FormEvent) => {
		event.preventDefault()
		const username = draft.username.trim(),
			email = draft.email.trim(),
			password = draft.password.trim()
		if (!edited)
			return void run(
				async () => {
					const created = await userService.createUser({
						username,
						email,
						password,
						role: draft.role,
						tutorialEnabled: draft.tutorialEnabled,
						preferredLanguage: draft.preferredLanguage || null,
					})
					if (draft.avatarUrl) await userService.updateUser(created.id, { avatarUrl: draft.avatarUrl })
				},
				t('admin.users.created', { username })
			)
		const before = draftOf(edited)
		void run(
			async () => {
				await userService.updateUser(edited.id, {
					username,
					role: draft.role,
					tutorialEnabled: draft.tutorialEnabled,
					...(email !== before.email ? { email } : {}),
					...(draft.avatarUrl !== before.avatarUrl ? { avatarUrl: draft.avatarUrl } : {}),
					...(draft.preferredLanguage && draft.preferredLanguage !== before.preferredLanguage ? { preferredLanguage: draft.preferredLanguage } : {}),
				})
				if (password || removingPassword) await userService.changePassword(edited.id, { newPassword: password })
				if (edited.id !== currentUser?.id) return
				await dispatch(fetchUserPreferences(edited.id))
				if (draft.preferredLanguage !== before.preferredLanguage) await accountLanguage?.refresh()
			},
			t('admin.users.saved', { username })
		)
	}

	const term = search.trim().toLowerCase()
	const shown = users?.filter((user) => !term || user.username.toLowerCase().includes(term) || user.email?.toLowerCase().includes(term))

	return (
		<div className='admin-users'>
			<div className='admin-header'>
				<h1>{t('admin.users.title')}</h1>
				<button type='button' className='gdb-button gdb-button--primary' onClick={() => open('new')}>
					<CollectionIcon name='plus' />
					{t('admin.users.add')}
				</button>
			</div>

			<div role='status' className='admin-users__notice'>
				{notice && <p>{notice}</p>}
			</div>
			{loadFailed && (
				<p className='gdb-error' role='alert'>
					{t('admin.users.loadError')}{' '}
					<button type='button' className='gdb-text-button' onClick={() => void load()}>
						{t('gallery.common.retry')}
					</button>
				</p>
			)}
			{users && users.length > 6 && (
				<input
					type='search'
					className='admin-users__search'
					value={search}
					placeholder={t('admin.users.search')}
					aria-label={t('admin.users.search')}
					onChange={(event) => setSearch(event.target.value)}
				/>
			)}

			<ul className='admin-users__list' aria-busy={!users && !loadFailed}>
				{!users &&
					!loadFailed &&
					Array.from({ length: 4 }, (_, index) => (
						<li key={index} className='admin-users__loading' aria-hidden='true'>
							<i />
							<i />
						</li>
					))}
				{shown?.map((user) => (
					<li key={user.id}>
						<button type='button' onClick={() => open(user)} aria-label={t('admin.users.editNamed', { username: user.username })}>
							<UserAvatar user={user} size={44} />
							<span className='admin-users__name'>
								<strong>
									{user.username}
									{user.id === currentUser?.id && <em>{t('admin.users.you')}</em>}
								</strong>
								<small>{user.email || t('admin.users.noEmail')}</small>
							</span>
							<span className='admin-users__role' data-admin={user.role === 'Admin' || undefined}>
								{t(user.role === 'Admin' ? 'admin.users.roleAdmin' : 'admin.users.roleStandard')}
							</span>
							<span className='admin-users__since'>
								{user.hasPassword === false && <b>{t('admin.users.noPassword')}</b>}
								{user.createdAt && t('admin.users.since', { date: formatCollectionDate(user.createdAt, i18n.language) })}
							</span>
							<CollectionIcon name='edit' />
						</button>
					</li>
				))}
			</ul>
			{shown?.length === 0 && <p className='gdb-hint'>{t('admin.users.none')}</p>}

			<CollectionSheet
				open={editing !== null}
				onClose={() => setEditing(null)}
				closeDisabled={busy}
				title={edited ? t('admin.users.editTitle') : t('admin.users.addTitle')}
				className='admin-users-sheet'
				initialFocusRef={edited ? undefined : nameInput}
				footer={
					<>
						<button type='button' className='gdb-button' onClick={() => setEditing(null)} disabled={busy}>
							{t('admin.crud.cancel')}
						</button>
						<button type='submit' form='gdb-user-form' className='gdb-button gdb-button--primary' disabled={busy || deleting}>
							{t(busy ? 'common.saving' : edited ? 'admin.users.save' : 'admin.users.add')}
						</button>
					</>
				}>
				<form id='gdb-user-form' className='gdb-form' onSubmit={save}>
					<UserAvatarField
						user={{ username: draft.username, avatarUrl: draft.avatarUrl, steamAvatarUrl: edited?.steamAvatarUrl }}
						disabled={busy}
						onChange={(avatarUrl) => change({ avatarUrl })}
					/>
					<label>
						{t('admin.users.name')}
						<input ref={nameInput} value={draft.username} maxLength={50} autoComplete='off' required onChange={(event) => change({ username: event.target.value })} />
					</label>
					<label>
						{t('admin.users.email')}
						<input type='email' value={draft.email} maxLength={254} autoComplete='off' onChange={(event) => change({ email: event.target.value })} />
						<small>{t('accountAccess.emailHint')}</small>
					</label>
					<label>
						{t(edited ? 'admin.users.newPassword' : 'admin.users.password')}
						<input type='password' value={draft.password} autoComplete='new-password' disabled={removingPassword} onChange={(event) => change({ password: event.target.value })} />
						<small>{t(edited ? 'admin.users.newPasswordHint' : 'admin.users.passwordHint')}</small>
					</label>
					{edited?.hasPassword && (
						<label className='gdb-check-label'>
							<input
								type='checkbox'
								checked={removingPassword}
								onChange={(event) => {
									setRemovingPassword(event.target.checked)
									if (event.target.checked) change({ password: '' })
								}}
							/>
							{t('admin.users.removePassword')}
						</label>
					)}
					<div className='gdb-form-grid'>
						<label>
							{t('admin.users.role')}
							<select value={draft.role} onChange={(event) => change({ role: event.target.value as UserRole })}>
								<option value='Standard'>{t('admin.users.roleStandard')}</option>
								<option value='Admin'>{t('admin.users.roleAdmin')}</option>
							</select>
						</label>
						<label>
							{t('accountLanguage.label')}
							<select value={draft.preferredLanguage} onChange={(event) => change({ preferredLanguage: event.target.value as UserLanguage })}>
								{!draft.preferredLanguage && <option value=''>{t('accountLanguage.unassigned')}</option>}
								<option value='en'>English</option>
								<option value='es'>Español</option>
							</select>
						</label>
					</div>
					<label className='gdb-check-label'>
						<input type='checkbox' checked={draft.tutorialEnabled} onChange={(event) => change({ tutorialEnabled: event.target.checked })} />
						{t('guide.enableForUser')}
					</label>
				</form>

				{error && (
					<p className='gdb-error' role='alert'>
						{error}
					</p>
				)}

				{edited && !edited.isDefault && edited.id !== currentUser?.id && (
					<div className='admin-users-sheet__delete'>
						{deleting ? (
							<>
								<p>{t('admin.users.deleteWarning', { username: edited.username })}</p>
								<div>
									<button
										type='button'
										className='gdb-button gdb-button--danger'
										disabled={busy}
										onClick={() => void run(() => userService.deleteUser(edited.id), t('admin.users.deleted', { username: edited.username }))}>
										{t('admin.users.deleteConfirm')}
									</button>
									<button type='button' className='gdb-button' disabled={busy} onClick={() => setDeleting(false)}>
										{t('admin.crud.cancel')}
									</button>
								</div>
							</>
						) : (
							<button type='button' className='gdb-text-button' disabled={busy} onClick={() => setDeleting(true)}>
								{t('admin.users.delete')}
							</button>
						)}
					</div>
				)}
			</CollectionSheet>
		</div>
	)
}

export default AdminUsers
