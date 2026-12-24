import { useTranslation } from 'react-i18next'
import type { ImportSummary } from '@/services/DataExportService'
import './ImportSummaryDetails.scss'

const SHOWN = 10

const RowList = ({ rows }: { rows: string[] }) => {
	const { t } = useTranslation()
	return (
		<ul>
			{rows.slice(0, SHOWN).map((row, index) => (
				<li key={index}>{row}</li>
			))}
			{rows.length > SHOWN && <li>{t('admin.dataImport.andMore', { count: rows.length - SHOWN })}</li>}
		</ul>
	)
}

/** What confirming an import, or undoing one, is going to do. */
export const ImportSummaryDetails = ({ summary, undo = false }: { summary: ImportSummary; undo?: boolean }) => {
	const { t, i18n } = useTranslation()
	const made = summary.copyDate ? new Date(summary.copyDate).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : null

	return (
		<div className='import-summary'>
			{!undo && <p>{made ? t('admin.dataImport.copyDate', { date: made }) : t('admin.dataImport.copyDateUnknown')}</p>}
			<p>
				<strong>
					{undo
						? t('admin.dataImport.undoTotals', { reverted: summary.overwritten, removed: summary.removed, recovered: summary.added })
						: t('admin.dataImport.totals', { added: summary.added, overwritten: summary.overwritten })}
					{!undo && summary.removed > 0 && ` ${t('admin.dataImport.totalsRemoved', { count: summary.removed })}`}
				</strong>
			</p>
			{!undo && summary.newerThanCopy > 0 && <p className='import-summary__warning'>{t('admin.dataImport.newer', { count: summary.newerThanCopy })}</p>}
			{undo && summary.editedSince > 0 && <p className='import-summary__warning'>{t('admin.dataImport.editedSince', { count: summary.editedSince })}</p>}
			{undo && summary.kept > 0 && <p>{t('admin.dataImport.kept', { count: summary.kept })}</p>}
			{undo && summary.skipped > 0 && <p>{t('admin.dataImport.skipped', { count: summary.skipped })}</p>}
			{summary.tables.length > 0 && (
				<details>
					<summary>{t('admin.dataImport.byType')}</summary>
					<ul>
						{summary.tables.map((row) => (
							<li key={row.table}>
								{t(`admin.dataImport.tables.${row.table}`, { defaultValue: row.table })}:{' '}
								{[
									row.added > 0 && t(undo ? 'admin.dataImport.countRecovered' : 'admin.dataImport.countAdded', { count: row.added }),
									row.overwritten > 0 && t(undo ? 'admin.dataImport.countReverted' : 'admin.dataImport.countOverwritten', { count: row.overwritten }),
									row.removed > 0 && t('admin.dataImport.countRemoved', { count: row.removed }),
								]
									.filter(Boolean)
									.join(', ')}
							</li>
						))}
					</ul>
				</details>
			)}
			{summary.omittedInCopy > 0 && <p className='import-summary__warning'>{t('admin.dataImport.omittedInCopy', { count: summary.omittedInCopy })}</p>}
			{summary.omittedNow.length > 0 && (
				<div className='import-summary__warning'>
					<p>{t('admin.dataImport.omittedNow', { count: summary.omittedNow.length })}</p>
					<RowList rows={summary.omittedNow} />
				</div>
			)}
			{summary.warnings.length > 0 && (
				<div>
					<p>{t('admin.dataImport.warnings')}</p>
					<RowList rows={summary.warnings} />
				</div>
			)}
			<p>{t('admin.dataImport.copyFirst')}</p>
		</div>
	)
}
