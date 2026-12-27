import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { CollectionSheet } from '@/components/Collection/CollectionSheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { PHONE } from './wishlistFormat'

export type MenuEntry =
	| { label: string; onSelect: () => void; disabled?: boolean; checked?: boolean }
	/** An external page, or a archivelink link that opens in the torrent client. */
	| { label: string; href: string }

type Props = { label: string; entries: MenuEntry[]; footer?: ReactNode; title?: string }

/** The "···" menu of the list and of each game. On a phone it is a sheet, which the Back button closes. */
export function WishlistMenu(props: Props) {
	return useMediaQuery(PHONE) ? <SheetMenu {...props} /> : <PopupMenu {...props} />
}

function SheetMenu({ label, entries, footer, title }: Props) {
	const [open, setOpen] = useState(false)
	const close = () => setOpen(false)
	return (
		<>
			<button type='button' className='gdb-icon-button' aria-label={label} aria-haspopup='dialog' onClick={() => setOpen(true)}>
				<CollectionIcon name='more' />
			</button>
			<CollectionSheet open={open} onClose={close} title={title ?? label} className='wl-sheet wl-choices-sheet'>
				<div className='wl-choices'>
					{entries.map((entry) =>
						'href' in entry ? (
							<a key={entry.label} href={entry.href} {...(entry.href.startsWith('archivelink:') ? {} : { target: '_blank', rel: 'noreferrer' })} onClick={close}>
								{entry.label}
								<CollectionIcon name={entry.href.startsWith('archivelink:') ? 'archivelink' : 'external'} />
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
				{footer}
			</CollectionSheet>
		</>
	)
}

/** Arrows move, Escape and outside clicks close. */
function PopupMenu({ label, entries, footer }: Props) {
	const [open, setOpen] = useState(false)
	const [place, setPlace] = useState<{ top?: number; bottom?: number; right: number }>()
	const root = useRef<HTMLDivElement>(null),
		trigger = useRef<HTMLButtonElement>(null),
		list = useRef<HTMLDivElement>(null),
		id = useId()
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
		items()[0]?.focus({ preventScroll: true })
	}, [open])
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
			close(true)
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
				<div id={id} ref={list} className='wl-menu__list' style={place} role='menu' aria-label={label}>
					{entries.map((entry) =>
						'href' in entry ? (
							<a
								key={entry.label}
								role='menuitem'
								tabIndex={-1}
								href={entry.href}
								{...(entry.href.startsWith('archivelink:') ? {} : { target: '_blank', rel: 'noreferrer' })}
								onClick={() => close(false)}>
								{entry.label}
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
					{footer}
				</div>
			)}
		</div>
	)
}
