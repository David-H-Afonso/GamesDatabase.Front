import { useTranslation } from 'react-i18next'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import type { useAddToGdb } from './useAddToGdb'
import type { useDealForge } from './useDealForge'
import type { useWishlistImport } from './useWishlistImport'

type Imports = ReturnType<typeof useWishlistImport>

const Failure = ({ error }: { error: string }) =>
	error ? (
		<p role='alert' className='wl-error'>
			{error}
		</p>
	) : null

/** The two ways to bring the list in. Also the body of the empty state. */
export function ImportChoices({ imports, loading, primary }: { imports: Imports; loading: boolean; primary?: boolean }) {
	const { t } = useTranslation()
	const { pending, saving, steamImporting, chooseFile, importItems, importFromSteam } = imports
	return (
		<>
			<div className='wl-import__choices'>
				<button
					type='button'
					className={`gdb-button${primary && !pending ? ' gdb-button--primary' : ''}`}
					disabled={steamImporting || loading || saving}
					onClick={() => void importFromSteam()}>
					{steamImporting ? t('admin.steam.wishlist.steamImporting') : t('admin.steam.wishlist.importFromSteam')}
				</button>
				<label className='gdb-button wl-upload'>
					{t('admin.steam.wishlist.selectFile')}
					<input
						type='file'
						accept='application/json,.json'
						disabled={steamImporting || saving}
						onChange={(event) => {
							void chooseFile(event.target.files?.[0])
							event.target.value = ''
						}}
					/>
				</label>
			</div>
			{pending && (
				<div className='wl-import__pending'>
					<strong>{t('admin.steam.wishlist.ready', { count: pending.items.length })}</strong>
					<p>
						{pending.analysisCountry
							? t('admin.steam.wishlist.importRestoresAnalysis', { country: pending.analysisCountry })
							: t('admin.steam.wishlist.importDoesNotRestorePrices')}
					</p>
					<div className='wl-import__choices'>
						<button type='button' className='gdb-button gdb-button--primary' disabled={saving} onClick={() => void importItems(false)}>
							{t('admin.steam.wishlist.merge')}
						</button>
						<button type='button' className='gdb-button' disabled={saving || pending.complete === false} onClick={() => void importItems(true)}>
							{t('admin.steam.wishlist.replace')}
						</button>
					</div>
				</div>
			)}
		</>
	)
}

export function ImportSheet({ imports, loading, error, onClose }: { imports: Imports; loading: boolean; error: string; onClose: () => void }) {
	const { t } = useTranslation()
	return (
		<CollectionSheet open className='wl-sheet' title={t('admin.steam.wishlist.importTitle')} subtitle={t('admin.steam.wishlist.help')} onClose={onClose}>
			<Failure error={error} />
			<ImportChoices imports={imports} loading={loading} />
		</CollectionSheet>
	)
}

export function DealForgeSheet({ dealForge, error, onClose }: { dealForge: ReturnType<typeof useDealForge>; error: string; onClose: () => void }) {
	const { t } = useTranslation()
	const { pairing, copyStatus, pairBrowser, copyPairing } = dealForge
	return (
		<CollectionSheet open className='wl-sheet' title={t('admin.steam.wishlist.pairTitle')} subtitle={t('admin.steam.wishlist.pairDescription')} onClose={onClose}>
			<Failure error={error} />
			<button type='button' className='gdb-button' onClick={() => void pairBrowser()}>
				{t('admin.steam.wishlist.pairBrowser')}
			</button>
			{pairing && (
				<div className='wl-pairing'>
					<label>
						{t('admin.steam.wishlist.pairHelp')}
						<textarea rows={4} readOnly value={pairing} onFocus={(event) => event.target.select()} />
					</label>
					<button type='button' className='gdb-button' onClick={() => void copyPairing(pairing)}>
						{t('admin.steam.wishlist.copyPairing')}
					</button>
					<span role='status'>{copyStatus}</span>
				</div>
			)}
		</CollectionSheet>
	)
}

export function AddSheet({ gdb, error }: { gdb: ReturnType<typeof useAddToGdb>; error: string }) {
	const { t } = useTranslation()
	const { addItems, setAddItems, statuses, statusId, setStatusId, adding, current, saveToGdb, stopAdding } = gdb
	if (!addItems.length) return null
	const several = addItems.length > 1
	return (
		<CollectionSheet
			open
			className='wl-sheet'
			title={t('admin.steam.wishlist.addToGdb')}
			subtitle={several ? t('admin.steam.wishlist.jobSummary', { count: addItems.length }) : addItems[0].name}
			closeDisabled={adding}
			onClose={() => setAddItems([])}
			footer={
				<>
					{adding && several && (
						<button type='button' className='gdb-button' onClick={stopAdding}>
							{t('admin.steam.wishlist.stopAdding')}
						</button>
					)}
					<button type='button' className='gdb-button gdb-button--primary' disabled={!statusId || adding} onClick={() => void saveToGdb()}>
						{adding ? t('admin.steam.wishlist.adding') : t('admin.steam.wishlist.confirmAdd')}
					</button>
				</>
			}>
			<Failure error={error} />
			<label className='wl-field'>
				{t('admin.steam.wishlist.addStatus')}
				<select value={statusId} disabled={adding} onChange={(event) => setStatusId(Number(event.target.value))}>
					<option value={0}>{t('admin.steam.wishlist.chooseStatus')}</option>
					{statuses.map((status) => (
						<option key={status.id} value={status.id}>
							{status.name}
						</option>
					))}
				</select>
			</label>
			{adding && several && (
				<p role='status'>{t('admin.steam.wishlist.addingProgress', { current: current + 1, total: addItems.length, name: addItems[current]?.name })}</p>
			)}
		</CollectionSheet>
	)
}
