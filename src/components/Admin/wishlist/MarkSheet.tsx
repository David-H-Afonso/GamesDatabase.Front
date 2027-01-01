import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import type { SteamWishlistItem } from '@/services/SteamService/SteamService'
import { automaticAdvice, availableModule } from '../wishlistSorting'
import { DECISION_SCORES } from './decision'
import type { WishlistData } from './useWishlistData'
import { adviceLabel } from './wishlistFormat'

/** Choose a recommendation by hand, or go back to the calculated one. */
export function MarkSheet({ item, data, onClose }: { item: SteamWishlistItem; data: WishlistData; onClose: () => void }) {
	const { t } = useTranslation()
	const [saving, setSaving] = useState(false)
	const [failed, setFailed] = useState(false)
	const meta = data.analysis[item.appId]
	const automatic = automaticAdvice(data.prices[item.appId], meta?.sources, meta).action
	const availableOn = automatic === 'available' ? availableModule(meta?.sources) : undefined
	const current = meta?.decision?.action
	const label = (action: string, on?: string) => {
		const value = adviceLabel(action, on, data.sources)
		return 'name' in value ? t(value.key, { name: value.name }) : t(value.key)
	}
	const choose = async (action: string | null) => {
		setSaving(true)
		setFailed(false)
		try {
			await data.mark(item.appId, action)
			onClose()
		} catch {
			setFailed(true)
			setSaving(false)
		}
	}
	const option = (action: string | null, text: string, note?: string) => (
		<button key={action ?? 'auto'} type='button' aria-pressed={(current ?? null) === action} disabled={saving} onClick={() => void choose(action)}>
			<span>
				{text}
				{note && <small>{note}</small>}
			</span>
			{(current ?? null) === action && <CollectionIcon name='check' />}
		</button>
	)
	return (
		<CollectionSheet open className='wl-sheet wl-choices-sheet' title={t('admin.steam.wishlist.markAs')} subtitle={item.name} onClose={onClose} closeDisabled={saving}>
			{failed && (
				<p role='alert' className='wl-error'>
					{t('admin.steam.wishlist.saveError')}
				</p>
			)}
			<div className='wl-choices'>
				{option(null, t('admin.steam.wishlist.markAuto'), label(automatic, availableOn))}
				{Object.keys(DECISION_SCORES).map((action) => option(action, label(action)))}
			</div>
			<p className='wl-quiet'>{t('admin.steam.wishlist.markHelp')}</p>
		</CollectionSheet>
	)
}
