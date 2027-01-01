import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { PHONE } from './wishlistFormat'

export type MenuEntry =
	| { label: string; onSelect: () => void; disabled?: boolean; checked?: boolean }
	/** An external https page, or a safe link opened by another app. */
	| { label: string; href: string; hint?: string }
	/** More entries, which take the place of the menu while they are open. */
	| { label: string; entries: MenuEntry[] }

type Props = { label: string; entries: MenuEntry[]; footer?: ReactNode; title?: string }

const isLink = (entry: MenuEntry): entry is { label: string; href: string } => 'href' in entry

/** The group that is open, if any, and the entries to show. */
function useGroup(entries: MenuEntry[], open: boolean) {
	const [group, setGroup] = useState<string | null>(null)
	if (!open && group) setGroup(null)
	const inside = entries.find((entry) => entry.label === group && 'entries' in entry)
	return { group, setGroup, shown: inside && 'entries' in inside ? inside.entries : entries }
}

/** The "···" menu of the list and of each game. On a phone it is a sheet, which the Back button closes. */
export function WishlistMenu(props: Props) {
	return useMediaQuery(PHONE) ? <SheetMenu {...props} /> : <PopupMenu {...props} />
}

function SheetMenu({ label, entries, footer, title }: Props) {
	const { t } = useTranslation()
	const [open, setOpen] = useState(false)
	const close = () => setOpen(false)
	const { group, setGroup, shown } = useGroup(entries, open)
	return (
		<>
			<button type='button' className='gdb-icon-button' aria-label={label} aria-haspopup='dialog' onClick={() => setOpen(true)}>
				<CollectionIcon name='more' />
			</button>
			<CollectionSheet open={open} onClose={close} title={title ?? label} className='wl-sheet wl-choices-sheet'>
				<div className='wl-choices'>
					{group && (
						<button type='button' className='wl-choices__back' aria-label={`${t('gallery.common.back')}: ${group}`} onClick={() => setGroup(null)}>
							<CollectionIcon name='previous' />
							{group}
						</button>
					)}
					{shown.map((entry) =>
						'entries' in entry ? (
							<button key={entry.label} type='button' aria-expanded={false} onClick={() => setGroup(entry.label)}>
								{entry.label}
								<CollectionIcon name='next' />
							</button>
						) : isLink(entry) ? (
							<a
								key={entry.label}
								href={entry.href}
								title={entry.hint}
								{...(entry.href.startsWith('https:') ? { target: '_blank', rel: 'noreferrer' } : {})}
								onClick={close}>
								<span className='wl-link-label'>
									{entry.label}
									{entry.hint && (
										<small className='wl-opens-app' aria-hidden='true'>
											{entry.hint}
										</small>
									)}
								</span>
								{entry.href.startsWith('https:') && <CollectionIcon name='external' />}
							</a>
						) : (
							<button
								key={entry.label}
								type='button'
								aria-pressed={entry.checked}
								disabled={entry.disabled}
								onClick={() => {
									close()
									entry.onSelect()
								}}>
								{entry.label}
								{entry.checked && <CollectionIcon name='check' />}
							</button>
						)
					)}
				</div>
				{!group && footer}
			</CollectionSheet>
		</>
	)
}

/** Arrows move, Escape and outside clicks close. */
function PopupMenu({ label, entries, footer }: Props) {
	const { t } = useTranslation()
	const [open, setOpen] = useState(false)
	const [place, setPlace] = useState<{ top?: number; bottom?: number; right: number }>()
	const root = useRef<HTMLDivElement>(null),
		trigger = useRef<HTMLButtonElement>(null),
		list = useRef<HTMLDivElement>(null),
		id = useId()
	const { group, setGroup, shown } = useGroup(entries, open)
	const from = useRef<string | null>(null)
	const items = () => Array.from(list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])
	const close = (restore: boolean) => {
		setOpen(false)
		if (restore) trigger.current?.focus()
	}
	// Placed on the window, so the scrolling table cannot cut it; upwards when the bottom would.
	useLayoutEffect(() => {
		if (!open || !list.current || !trigger.current) return
		const needed = list.current.offsetHeight + 12
		const rect = trigger.current.getBoundingClientRect()
		const right = Math.max(8, document.documentElement.clientWidth - rect.right)
		const above = window.innerHeight - rect.bottom < needed && rect.top > needed
		setPlace(above ? { bottom: window.innerHeight - rect.top + 4, right } : { top: rect.bottom + 4, right })
		// Into a group: its first entry. Back out: the entry that opened it.
		const all = items()
		const origin = all.find((item) => from.current && item.dataset.group === from.current)
		;(origin ?? all[group ? 1 : 0])?.focus({ preventScroll: true })
		from.current = group
	}, [open, group])
	useEffect(() => {
		if (!open) return
		const outside = (event: Event) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false)
		}
		// It does not follow its button: close it once a scroll has really moved the button away.
		const start = trigger.current?.getBoundingClientRect()
		const moved = () => {
			const now = trigger.current?.getBoundingClientRect()
			if (!start || !now || Math.abs(now.top - start.top) + Math.abs(now.left - start.left) > 2) setOpen(false)
		}
		document.addEventListener('pointerdown', outside)
		document.addEventListener('scroll', moved, true)
		window.addEventListener('resize', moved)
		return () => {
			document.removeEventListener('pointerdown', outside)
			document.removeEventListener('scroll', moved, true)
			window.removeEventListener('resize', moved)
		}
	}, [open])
	const onKeyDown = (event: KeyboardEvent) => {
		if (!open) return
		if (event.key === 'Escape') {
			event.preventDefault()
			event.stopPropagation()
			if (group) setGroup(null)
			else close(true)
			return
		}
		if (event.key === 'ArrowLeft' && group) {
			event.preventDefault()
			setGroup(null)
			return
		}
		const inner = (document.activeElement as HTMLElement | null)?.dataset.group
		if (event.key === 'ArrowRight' && inner) {
			event.preventDefault()
			setGroup(inner)
			return
		}
		if (event.key === 'Tab') {
			close(false)
			return
		}
		const all = items()
		const at = all.indexOf(document.activeElement as HTMLElement)
		const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key]
		if (next === undefined || !all.length) return
		event.preventDefault()
		all[(next + all.length) % all.length].focus()
	}
	return (
		<div className='wl-menu' ref={root} onKeyDown={onKeyDown}>
			<button
				ref={trigger}
				type='button'
				className='gdb-icon-button'
				aria-label={label}
				aria-haspopup='menu'
				aria-expanded={open}
				aria-controls={open ? id : undefined}
				onClick={() => setOpen(!open)}>
				<CollectionIcon name='more' />
			</button>
			{open && (
				<div id={id} ref={list} className='wl-menu__list' style={place} role='menu' aria-label={group ?? label}>
					{group && (
						<button type='button' role='menuitem' tabIndex={-1} className='wl-menu__back' aria-label={`${t('gallery.common.back')}: ${group}`} onClick={() => setGroup(null)}>
							<CollectionIcon name='previous' />
							{group}
						</button>
					)}
					{shown.map((entry) =>
						'entries' in entry ? (
							<button
								key={entry.label}
								type='button'
								role='menuitem'
								tabIndex={-1}
								aria-haspopup='menu'
								aria-expanded={false}
								data-group={entry.label}
								onClick={() => setGroup(entry.label)}>
								{entry.label}
								<CollectionIcon name='next' />
							</button>
						) : isLink(entry) ? (
							<a
								key={entry.label}
								role='menuitem'
								tabIndex={-1}
								href={entry.href}
								title={entry.hint}
								{...(entry.href.startsWith('https:') ? { target: '_blank', rel: 'noreferrer' } : {})}
								onClick={() => close(false)}>
								<span className='wl-link-label'>
									{entry.label}
									{entry.hint && (
										<small className='wl-opens-app' aria-hidden='true'>
											{entry.hint}
										</small>
									)}
								</span>
								{entry.href.startsWith('https:') && <CollectionIcon name='external' />}
							</a>
						) : (
							<button
								key={entry.label}
								type='button'
								tabIndex={-1}
								role={entry.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
								aria-checked={entry.checked}
								disabled={entry.disabled}
								onClick={() => {
									// Focus returns first, so a sheet opened by the entry gives it back here.
									close(true)
									entry.onSelect()
								}}>
								{entry.label}
								{entry.checked && <CollectionIcon name='check' />}
							</button>
						)
					)}
					{!group && footer}
				</div>
			)}
		</div>
	)
}
