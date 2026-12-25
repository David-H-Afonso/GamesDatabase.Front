import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'

export type MenuEntry =
	| { label: string; onSelect: () => void; disabled?: boolean; checked?: boolean }
	/** An external page, or a archivelink link that opens in the torrent client. */
	| { label: string; href: string }

/** The "···" menu of the list and of each game: arrows move, Escape and outside clicks close. */
export function WishlistMenu({ label, entries, footer }: { label: string; entries: MenuEntry[]; footer?: ReactNode }) {
	const [open, setOpen] = useState(false)
	const [above, setAbove] = useState(false)
	const root = useRef<HTMLDivElement>(null),
		trigger = useRef<HTMLButtonElement>(null),
		list = useRef<HTMLDivElement>(null),
		id = useId()
	const items = () => Array.from(list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])
	const close = (restore: boolean) => {
		setOpen(false)
		if (restore) trigger.current?.focus()
	}
	// Opens upwards when the bottom of the window would cut it.
	useLayoutEffect(() => {
		if (!open || !list.current || !trigger.current) return
		const needed = list.current.offsetHeight + 12
		const rect = trigger.current.getBoundingClientRect()
		setAbove(window.innerHeight - rect.bottom < needed && rect.top > needed)
		items()[0]?.focus({ preventScroll: true })
	}, [open])
	useEffect(() => {
		if (!open) return
		const outside = (event: Event) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false)
		}
		document.addEventListener('pointerdown', outside)
		return () => document.removeEventListener('pointerdown', outside)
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
				<div id={id} ref={list} className={`wl-menu__list${above ? ' wl-menu__list--above' : ''}`} role='menu' aria-label={label}>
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
