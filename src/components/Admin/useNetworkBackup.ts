import { useCallback, useEffect, useState } from 'react'
import { cancelNetworkBackup, getCurrentNetworkBackup, startNetworkBackup, type NetworkBackupJob } from '@/services/DataExportService'

/** The backup runs on the server: this follows it, also after leaving the screen and coming back. */
export const useNetworkBackup = () => {
	const [job, setJob] = useState<NetworkBackupJob | null>(null)
	const [loaded, setLoaded] = useState(false)
	const [busy, setBusy] = useState(false)
	const [problem, setProblem] = useState<'status' | 'start' | 'cancel' | null>(null)
	const active = job?.state === 'queued' || job?.state === 'running'

	const refresh = useCallback(async () => {
		try {
			const current = await getCurrentNetworkBackup()
			setJob(current?.job ?? null)
			setProblem(null)
		} catch {
			setProblem('status')
		} finally {
			setLoaded(true)
		}
	}, [])

	useEffect(() => {
		void refresh()
	}, [refresh])

	// Only reading the status repeats, and it stops at the first failed read.
	useEffect(() => {
		if (!active || problem === 'status') return
		const timer = setTimeout(() => void refresh(), 1000)
		return () => clearTimeout(timer)
	}, [active, job, problem, refresh])

	const run = async (action: () => Promise<{ job: NetworkBackupJob }>, failure: 'start' | 'cancel') => {
		setBusy(true)
		try {
			setJob((await action()).job)
			setProblem(null)
		} catch {
			setProblem(failure)
		} finally {
			setBusy(false)
		}
	}

	return {
		job,
		active,
		problem,
		refresh,
		canStart: loaded && !busy && !active,
		start: (fullExport: boolean) => run(() => startNetworkBackup(fullExport), 'start'),
		cancel: () => (job ? run(() => cancelNetworkBackup(job.id), 'cancel') : Promise.resolve()),
	}
}
