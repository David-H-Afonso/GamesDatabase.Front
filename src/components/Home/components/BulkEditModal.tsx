import { useEffect, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useGamePlatform, useGamePlayWith, useGamePlayedStatus } from '@/hooks'
import { useGameStatus } from '@/hooks/useGameStatus/useGameStatus'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSegmentedControl } from '@/components/Collection/CollectionSegmentedControl'
import { DiscardDialog, LeaveGuard } from '@/components/elements/DiscardChanges/DiscardChanges'
import { EditableMultiSelect } from '@/components/elements/EditableMultiSelect/EditableMultiSelect'
import { SavingNotice } from '@/components/elements/SavingNotice/SavingNotice'
import { saveErrorKey } from '@/components/elements/SaveFailure/saveErrorKey'
import type { BulkUpdateGameDto } from '@/models/api/Game'
import { bulkEditChanges, bulkEditCount, emptyBulkEditDraft, type BulkEditDraft, type BulkTextField } from '@/utils/bulkEdit'
import './GalleryBulkEdit.scss'

interface Props {
	isOpen: boolean
	onClose: () => void
	selectedCount: number
	onSave: (updates: BulkEditData) => Promise<void>
}

export type BulkEditData = Omit<BulkUpdateGameDto, 'gameIds'>
type Option = { id: number; name: string }
type Catalog = 'statuses' | 'platforms' | 'played' | 'people'

const listOf = (result: unknown): Option[] => {
	const list = Array.isArray(result) ? result : (result as { data?: unknown } | undefined)?.data
	return Array.isArray(list) ? list.map(({ id, name }: Option) => ({ id, name })) : []
}

/** One row: what it is, its control and the way back. Only the rows marked as changed are saved. */
const Field = ({
	id,
	label,
	changed,
	cleared = false,
	onClear,
	onUndo,
	children,
}: {
	/** Missing when the control brings its own label. */
	id?: string
	label: string
	changed: boolean
	cleared?: boolean
	onClear?: () => void
	onUndo: () => void
	children: ReactNode
}) => {
	const { t } = useTranslation()
	const action = changed ? 'undo' : onClear ? 'clear' : null
	return (
		<div className='bulk-edit-modal__field' data-changed={changed || undefined}>
			<div className='bulk-edit-modal__heading'>
				{id && !cleared ? <label htmlFor={id}>{label}</label> : <span>{label}</span>}
				{action && (
					<button type='button' className='gdb-text-button' aria-label={t(`home.bulk.${action}Named`, { field: label })} onClick={changed ? onUndo : onClear}>
						{t(`home.bulk.${action}`)}
					</button>
				)}
			</div>
			{cleared ? (
				<p className='bulk-edit-modal__cleared' role='status'>
					{t('home.bulk.willBeEmpty')}
				</p>
			) : (
				children
			)}
		</div>
	)
}

const BulkEditModal = ({ isOpen, onClose, selectedCount, onSave }: Props) => {
	const { t } = useTranslation()
	const id = useId()
	const { fetchActiveStatusList } = useGameStatus()
	const { fetchList: fetchPlatforms } = useGamePlatform()
	const { fetchOptions: fetchPeople } = useGamePlayWith()
	const { fetchActiveList: fetchPlayed } = useGamePlayedStatus()

	const [draft, setDraft] = useState<BulkEditDraft>(emptyBulkEditDraft)
	const [catalogs, setCatalogs] = useState<Record<Catalog, Option[]>>({ statuses: [], platforms: [], played: [], people: [] })
	const [isSaving, setIsSaving] = useState(false)
	const [confirmClose, setConfirmClose] = useState(false)
	const [notice, setNotice] = useState<{ message: string; role: 'status' | 'alert' } | null>(null)
	const count = bulkEditCount(draft)

	useEffect(() => {
		if (!isOpen) return
		let current = true
		const load = async (key: Catalog, read: () => Promise<unknown>) => {
			try {
				const options = listOf(await read())
				if (current) setCatalogs((known) => ({ ...known, [key]: options }))
			} catch {
				if (current) setNotice({ message: t('home.bulk.optionsError'), role: 'alert' })
			}
		}
		void load('statuses', fetchActiveStatusList)
		void load('platforms', () => fetchPlatforms())
		void load('played', () => fetchPlayed())
		void load('people', () => fetchPeople())
		return () => {
			current = false
		}
	}, [isOpen, fetchActiveStatusList, fetchPlatforms, fetchPeople, fetchPlayed, t])

	if (!isOpen) return null

	const change = (patch: Partial<BulkEditDraft>) => {
		setDraft((current) => ({ ...current, ...patch }))
		setNotice(null)
	}
	const close = () => {
		setDraft(emptyBulkEditDraft)
		setNotice(null)
		setConfirmClose(false)
		onClose()
	}
	const requestClose = () => {
		if (isSaving) return
		if (count) setConfirmClose(true)
		else close()
	}
	const save = async () => {
		if (isSaving) return
		if (!count) {
			setNotice({ message: t('home.bulk.alertNoChanges'), role: 'status' })
			return
		}
		setIsSaving(true)
		setNotice(null)
		try {
			await onSave(bulkEditChanges(draft))
			close()
		} catch (error) {
			const reason = saveErrorKey(error)
			setNotice({ message: t(reason === 'gallery.common.databaseBusy' ? reason : 'home.bulk.alertError'), role: 'alert' })
		} finally {
			setIsSaving(false)
		}
	}

	const row = (
		key: BulkTextField,
		label: string,
		control: (props: { id: string; value: string; onChange: (event: { target: { value: string } }) => void }) => ReactNode,
		clearable = true
	) => (
		<Field
			id={`${id}-${key}`}
			label={label}
			changed={draft[key] !== ''}
			cleared={draft[key] === null}
			onClear={clearable ? () => change({ [key]: null }) : undefined}
			onUndo={() => change({ [key]: '' })}>
			{control({ id: `${id}-${key}`, value: draft[key] ?? '', onChange: (event) => change({ [key]: event.target.value }) })}
		</Field>
	)
	const choice = (key: BulkTextField, label: string, options: Array<[value: string | number, label: string]>, clearable = true) =>
		row(
			key,
			label,
			(props) => (
				<select {...props}>
					<option value=''>{t('home.bulk.noChange')}</option>
					{options.map(([value, name]) => (
						<option key={value} value={value}>
							{name}
						</option>
					))}
				</select>
			),
			clearable
		)
	const named = (options: Option[]) => options.map(({ id, name }): [number, string] => [id, name])

	return (
		<>
			<CollectionSheet
				open
				onClose={requestClose}
				holdEscape={count > 0}
				title={t('home.bulk.title')}
				subtitle={t('home.bulk.editing', { count: selectedCount })}
				className='bulk-edit-modal'
				footer={
					<>
						<button type='button' className='gdb-button' onClick={requestClose} disabled={isSaving}>
							{t('home.bulk.cancel')}
						</button>
						<button type='submit' form='gdb-bulk-edit-form' className='gdb-button gdb-button--primary' disabled={isSaving}>
							{isSaving ? t('home.bulk.saving') : count ? t('home.bulk.saveCount', { count }) : t('home.bulk.save')}
							<CollectionIcon name='check' />
						</button>
					</>
				}>
				<form
					id='gdb-bulk-edit-form'
					className='gdb-form'
					onSubmit={(event) => {
						event.preventDefault()
						event.stopPropagation()
						void save()
					}}>
					{notice && (
						<p className='gdb-error' role={notice.role}>
							{notice.message}
						</p>
					)}
					{isSaving && <SavingNotice />}
					<fieldset disabled={isSaving} className='bulk-edit-modal__section'>
						<legend>{t('gallery.detail.personal')}</legend>
						<div className='gdb-form-grid'>
							{choice('statusId', t('home.bulk.fieldStatus'), named(catalogs.statuses), false)}
							{choice('playedStatusId', t('home.bulk.fieldPlayedStatus'), named(catalogs.played))}
							{row('started', t('gallery.detail.startDate'), (props) => (
								<input type='date' {...props} />
							))}
							{row('finished', t('gallery.detail.finishDate'), (props) => (
								<input type='date' {...props} />
							))}
							{row('grade', t('gallery.detail.grade'), (props) => (
								<input type='number' min={0} max={100} step={1} placeholder={t('home.bulk.noChange')} {...props} />
							))}
							{choice(
								'manualCompletion',
								t('gallery.detail.manualCompleted'),
								[
									['none', t('gallery.detail.manualCompletionNone')],
									['completed', t('gallery.detail.manualCompletionCompleted')],
									['full', t('gallery.detail.manualCompletionFull')],
								],
								false
							)}
							{choice(
								'favorite',
								t('home.filters.favorite'),
								[
									['true', t('home.bulk.favoriteAdd')],
									['false', t('home.bulk.favoriteRemove')],
								],
								false
							)}
							<Field
								label={t('home.bulk.fieldPlayWith')}
								changed={draft.playWithIds === null || draft.playWithIds.length > 0}
								cleared={draft.playWithIds === null}
								onClear={() => change({ playWithIds: null })}
								onUndo={() => change({ playWithIds: [] })}>
								<EditableMultiSelect
									label={t('home.bulk.fieldPlayWith')}
									hideLabel
									emptyLabel={t('home.bulk.noChange')}
									options={catalogs.people}
									values={draft.playWithIds ?? []}
									onChange={(playWithIds) => change({ playWithIds })}
								/>
							</Field>
							{Boolean(draft.playWithIds?.length) && (
								<CollectionSegmentedControl
									className='bulk-edit-modal__mode'
									label={t('home.bulk.peopleMode')}
									value={draft.playWithMode}
									options={(['add', 'replace', 'remove'] as const).map((value) => ({ value, label: t(`home.bulk.peopleModes.${value}`) }))}
									onChange={(playWithMode) => change({ playWithMode })}
								/>
							)}
							{row('comment', t('gallery.detail.notes'), (props) => (
								<textarea rows={3} placeholder={t('home.bulk.noChange')} {...props} />
							))}
							{Boolean(draft.comment?.trim()) && (
								<CollectionSegmentedControl
									className='bulk-edit-modal__mode'
									label={t('home.bulk.commentMode')}
									value={draft.commentMode}
									options={(['append', 'replace'] as const).map((value) => ({ value, label: t(`home.bulk.commentModes.${value}`) }))}
									onChange={(commentMode) => change({ commentMode })}
								/>
							)}
						</div>
					</fieldset>
					<fieldset disabled={isSaving} className='bulk-edit-modal__section'>
						<legend>{t('gallery.detail.game')}</legend>
						<div className='gdb-form-grid'>
							{choice('platformId', t('home.bulk.fieldPlatform'), named(catalogs.platforms))}
							{choice('isCheaperByKey', t('home.bulk.fieldCheaperBy'), [
								['true', t('home.bulk.cheaperKey')],
								['false', t('home.bulk.cheaperStore')],
							])}
							{row('developer', t('home.bulk.fieldDeveloper'), (props) => (
								<input type='text' maxLength={150} placeholder={t('home.bulk.noChange')} {...props} />
							))}
							{row('released', t('game.details.fieldReleased'), (props) => (
								<input type='date' {...props} />
							))}
						</div>
					</fieldset>
				</form>
			</CollectionSheet>
			<DiscardDialog isOpen={confirmClose} onDiscard={close} onKeep={() => setConfirmClose(false)} />
			<LeaveGuard when={count > 0 && !isSaving} />
		</>
	)
}

export default BulkEditModal
