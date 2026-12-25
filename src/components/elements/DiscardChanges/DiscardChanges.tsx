import { useContext, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import { ConfirmDialog } from '@/components/elements/ConfirmDialog/ConfirmDialog'

export const DiscardDialog = ({ isOpen, onDiscard, onKeep }: { isOpen: boolean; onDiscard: () => void; onKeep: () => void }) => {
	const { t } = useTranslation()
	return (
		<ConfirmDialog
			isOpen={isOpen}
			title={t('common.discardTitle')}
			message={t('common.discardMessage')}
			confirmLabel={t('common.discard')}
			cancelLabel={t('common.keepEditing')}
			onConfirm={onDiscard}
			onCancel={onKeep}
		/>
	)
}

const RouteGuard = ({ when }: { when: boolean }) => {
	// Going to the login screen is a forced sign-out: never hold that.
	const blocker = useBlocker(({ currentLocation, nextLocation }) => when && nextLocation.pathname !== '/login' && currentLocation.pathname !== nextLocation.pathname)
	return <DiscardDialog isOpen={blocker.state === 'blocked'} onDiscard={() => blocker.proceed?.()} onKeep={() => blocker.reset?.()} />
}

/** Holds Back, links and reload while there is unsaved work. */
export const LeaveGuard = ({ when }: { when: boolean }) => {
	const dataRouter = useContext(UNSAFE_DataRouterContext)
	useEffect(() => {
		if (!when) return
		const warn = (event: BeforeUnloadEvent) => event.preventDefault()
		window.addEventListener('beforeunload', warn)
		return () => window.removeEventListener('beforeunload', warn)
	}, [when])
	return dataRouter ? <RouteGuard when={when} /> : null
}
