import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '@/components/elements'
import { getCompanionDevices, removeCompanionDevice, type CompanionDevice } from '@/services/CompanionIntegrationService/CompanionIntegrationService'
import { formatDate } from '@/utils/dateFormat/dateFormat'

const statusOf = (error: unknown) => (error as { status?: number } | null)?.status
const isConnected = (device: CompanionDevice) => !device.revokedAt && (!device.expiresAt || new Date(device.expiresAt).getTime() > Date.now())

/** PCs allowed to send play sessions. Nothing is shown when this server does not offer GDB Companion. */
export const ConnectedPcs = () => {
	const { t } = useTranslation()
	const [devices, setDevices] = useState<CompanionDevice[]>([])
	const [state, setState] = useState<'loading' | 'ready' | 'error' | 'unavailable'>('loading')
	const [pending, setPending] = useState<CompanionDevice | null>(null)
	const [removing, setRemoving] = useState(false)
	const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null)
	const mounted = useRef(true)

	const load = useCallback(async () => {
		setState('loading')
		try {
			const found = await getCompanionDevices()
			if (!mounted.current) return
			setDevices(found.filter(isConnected))
			setState('ready')
		} catch (error) {
			if (mounted.current) setState(statusOf(error) === 404 ? 'unavailable' : 'error')
		}
	}, [])

	useEffect(() => {
		mounted.current = true
		void load()
		return () => {
			mounted.current = false
		}
	}, [load])

	const remove = async (device: CompanionDevice) => {
		setRemoving(true)
		setNotice(null)
		try {
			await removeCompanionDevice(device.id).catch((error: unknown) => {
				// Already removed from another screen: the result is the one asked for.
				if (statusOf(error) !== 404) throw error
			})
			if (!mounted.current) return
			setDevices((current) => current.filter((item) => item.id !== device.id))
			setNotice({ text: t('entryflows.companion.devices.removed', { name: device.deviceName }), ok: true })
		} catch {
			if (mounted.current) setNotice({ text: t('entryflows.companion.devices.removeError'), ok: false })
		} finally {
			if (mounted.current) {
				setRemoving(false)
				setPending(null)
			}
		}
	}

	if (state === 'loading' || state === 'unavailable') return null

	return (
		<section className='admin-preferences__section' aria-labelledby='connected-pcs-title'>
			<h2 id='connected-pcs-title' className='admin-preferences__section-title'>
				{t('entryflows.companion.devices.title')}
			</h2>
			{state === 'error' ? (
				<div className='admin-preferences__read-error' role='alert'>
					<p>{t('entryflows.companion.devices.loadError')}</p>
					<button type='button' className='btn btn-secondary' onClick={() => void load()}>
						{t('common.retry')}
					</button>
				</div>
			) : (
				<>
					<p className='admin-preferences__option-description'>{t(`entryflows.companion.devices.${devices.length ? 'description' : 'empty'}`)}</p>
					{devices.length > 0 && (
						<ul className='admin-preferences__sessions'>
							{devices.map((device) => (
								<li key={device.id}>
									<div>
										<strong>{device.deviceName}</strong>
										<span>{t('entryflows.companion.devices.dates', { connected: formatDate(device.createdAt), used: formatDate(device.lastUsedAt ?? device.createdAt) })}</span>
									</div>
									<button
										type='button'
										className='btn btn-small btn-secondary'
										aria-label={t('entryflows.companion.devices.removeNamed', { name: device.deviceName })}
										onClick={() => setPending(device)}>
										{t('entryflows.companion.devices.remove')}
									</button>
								</li>
							))}
						</ul>
					)}
				</>
			)}
			{notice && (
				<div role={notice.ok ? 'status' : 'alert'} className={`admin-preferences__message admin-preferences__message--${notice.ok ? 'success' : 'error'}`}>
					{notice.text}
				</div>
			)}
			<ConfirmDialog
				isOpen={pending !== null}
				title={t('entryflows.companion.devices.confirmTitle', { name: pending?.deviceName })}
				message={t('entryflows.companion.devices.confirmMessage')}
				confirmLabel={t('entryflows.companion.devices.remove')}
				isConfirming={removing}
				onConfirm={() => pending && void remove(pending)}
				onCancel={() => setPending(null)}
			/>
		</section>
	)
}
