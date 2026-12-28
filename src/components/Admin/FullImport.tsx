import { useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
	downloadBlob,
	downloadSafetyCopy,
	importFullDatabase,
	listSafetyCopies,
	previewImport,
	previewSafetyCopyRestore,
	restoreSafetyCopy,
	type FullImportResult,
	type ImportSummary,
	type SafetyCopy,
} from '@/services/DataExportService'
import { useGames } from '@/hooks/useGames'
import { ActionRow } from './dataExport/ActionRow'
import { ImportSummaryDetails } from './ImportSummaryDetails'

interface FullImportProps {
	disabled: boolean
	onBusy: (busy: boolean) => void
	askConfirm: (title: string, message: ReactNode, variant?: 'danger' | 'primary') => Promise<boolean>
	showMessage: (text: string, type: 'success' | 'error') => void
}

type ApiError = { status?: number; code?: string; details?: string[] }

const changes = (summary: ImportSummary) => summary.added + summary.overwritten + summary.removed

/** Full import: summary and confirmation first, and the copies that let an import be taken back. */
export const FullImport = ({ disabled, onBusy, askConfirm, showMessage }: FullImportProps) => {
	const { t, i18n } = useTranslation()
	const { refreshGames, filters } = useGames()
	const [copies, setCopies] = useState<SafetyCopy[]>([])
	const [working, setWorking] = useState(false)

	const loadCopies = useCallback(async () => {
		try {
			setCopies((await listSafetyCopies()) ?? [])
		} catch (error) {
			console.error('Safety copies error:', error)
		}
	}, [])

	useEffect(() => {
		void loadCopies()
	}, [loadCopies])

	const busy = (value: boolean) => {
		setWorking(value)
		onBusy(value)
	}

	const showError = (error: unknown) => {
		const { status, code, details } = (error ?? {}) as ApiError
		if (code === 'safetyCopyFailed') showMessage(t('admin.dataImport.copyFailed'), 'error')
		else if (code === 'notLatestImport') showMessage(t('admin.dataImport.notLatest'), 'error')
		else if (status === 400) showMessage([t('admin.dataExport.importRejected'), ...(details ?? []).map((detail) => `- ${detail}`)].join('\n'), 'error')
		else if (status === 413) showMessage(t('admin.dataExport.importTooLarge'), 'error')
		else showMessage(t('admin.dataExport.importUnknown'), 'error')
	}

	// The library can change while the summary is read: then it is made again and asked again.
	const confirmAndApply = async (
		preview: () => Promise<ImportSummary>,
		ask: (summary: ImportSummary, again: boolean) => Promise<boolean>,
		apply: (summary: ImportSummary) => Promise<void>
	) => {
		for (let attempt = 0; attempt < 3; attempt++) {
			const summary = await preview()
			if (!(await ask(summary, attempt > 0))) return
			try {
				await apply(summary)
				return
			} catch (error) {
				if ((error as ApiError).code !== 'importStateChanged') throw error
			}
		}
		showMessage(t('admin.dataImport.keepsChanging'), 'error')
	}

	const describeResult = (result: FullImportResult) => {
		const counts = (key: string, value?: { imported: number; updated?: number }) =>
			value ? t(`admin.dataExport.${key}`, { added: value.imported, updated: value.updated ?? 0 }) : null
		return [
			t('admin.dataExport.importSuccessTitle'),
			'',
			counts('msgImportPlatforms', result.catalogs.platforms),
			counts('msgImportStatuses', result.catalogs.statuses),
			counts('msgImportPlayWith', result.catalogs.playWiths),
			counts('msgImportPlayedStatuses', result.catalogs.playedStatuses),
			counts('msgImportReplayTypes', result.catalogs.replayTypes),
			counts('msgImportViews', result.views),
			counts('msgImportGames', result.games),
			counts('msgImportReplays', result.replays),
			counts('msgImportHistory', result.history),
			counts('msgImportAchievements', result.achievements),
			counts('msgImportWishlist', result.wishlist),
			...(result.errors?.length ? ['', t('admin.dataExport.importWarnings'), ...result.errors.map((error) => `- ${error}`)] : []),
		]
			.filter((line) => line !== null)
			.join('\n')
	}

	const run = async (operation: () => Promise<void>) => {
		try {
			busy(true)
			await operation()
		} catch (error) {
			console.error('Full import error:', error)
			showError(error)
		} finally {
			// The list is current before its buttons can be used again.
			await loadCopies()
			busy(false)
		}
	}

	const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.target
		const file = input.files?.[0]
		if (!file) return

		await run(() =>
			confirmAndApply(
				() => previewImport(file),
				async (summary, again) => {
					if (changes(summary) === 0) {
						showMessage([t('admin.dataImport.nothingToImport'), ...summary.warnings.map((warning) => `- ${warning}`)].join('\n'), summary.warnings.length ? 'error' : 'success')
						return false
					}
					return await askConfirm(t(again ? 'admin.dataImport.changedTitle' : 'admin.dataImport.confirmTitle'), <ImportSummaryDetails summary={summary} />, 'primary')
				},
				async (summary) => {
					const { result } = await importFullDatabase(file, summary.confirmation)
					showMessage(describeResult(result), result.errors?.length ? 'error' : 'success')
					await refreshGames(filters)
				}
			)
		)
		input.value = ''
	}

	const handleUndo = (copy: SafetyCopy) =>
		run(() =>
			confirmAndApply(
				() => previewSafetyCopyRestore(copy.id),
				async (summary, again) => {
					if (changes(summary) === 0) {
						showMessage(t('admin.dataImport.nothingToUndo'), 'success')
						return false
					}
					return await askConfirm(t(again ? 'admin.dataImport.changedTitle' : 'admin.dataImport.undoTitle'), <ImportSummaryDetails summary={summary} undo />)
				},
				async (summary) => {
					await restoreSafetyCopy(copy.id, summary.confirmation)
					showMessage(t('admin.dataImport.undone'), 'success')
					await refreshGames(filters)
				}
			)
		)

	const handleDownload = async (copy: SafetyCopy) => {
		try {
			downloadBlob(await downloadSafetyCopy(copy.id), `database_before_import_${copy.id}.csv`)
		} catch (error) {
			console.error('Safety copy download error:', error)
			showMessage(t('admin.dataImport.downloadFailed'), 'error')
		}
	}

	const formatDate = (value: string) => new Date(value).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })

	return (
		<>
			<ActionRow
				title={t('admin.dataExport.importDbTitle')}
				text={t('admin.dataExport.importDbDesc')}
				moreLabel={t('admin.dataExport.importDbMore')}
				more={[t('admin.dataExport.importDbMerge'), t('admin.dataExport.importDbAtomic'), t('admin.dataExport.importDbHint')]}>
				<div className='file-input-container'>
					<input type='file' accept='.csv' onChange={handleImport} disabled={disabled || working} id='csv-full-import' className='file-input' />
					<label htmlFor='csv-full-import' className='file-input-label gdb-button'>
						{working ? t('admin.dataExport.importing') : t('admin.dataExport.importBtn')}
					</label>
				</div>
			</ActionRow>
			{copies.length > 0 && (
				<details className='de-row de-copies'>
					<summary>{t('admin.dataImport.copiesTitle', { count: copies.length })}</summary>
					<p>{t('admin.dataImport.copiesDesc')}</p>
					<ul>
						{copies.map((copy) => {
							const date = formatDate(copy.createdAt)
							return (
								<li key={copy.id}>
									<div>
										<span>{t(copy.kind === 'undo' ? 'admin.dataImport.beforeUndo' : 'admin.dataImport.beforeImport', { date })}</span>
										<small>
											{copy.source && copy.kind === 'import' ? `${copy.source}, ` : ''}
											{t('admin.dataImport.copyCounts', { added: copy.added, overwritten: copy.overwritten, removed: copy.removed })}
										</small>
									</div>
									<button type='button' className='gdb-button' onClick={() => void handleDownload(copy)} aria-label={t('admin.dataImport.downloadLabel', { date })}>
										{t('admin.dataImport.download')}
									</button>
									{copy.canUndo && (
										<button
											type='button'
											className='gdb-button'
											onClick={() => void handleUndo(copy)}
											disabled={disabled || working}
											aria-label={t('admin.dataImport.undoLabel', { date })}>
											{t(copy.kind === 'undo' ? 'admin.dataImport.redo' : 'admin.dataImport.undo')}
										</button>
									)}
								</li>
							)
						})}
					</ul>
				</details>
			)}
		</>
	)
}
