import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CollectionIcon, type CollectionIconName } from '@/components/Collection/CollectionIcon'

export interface NavItem {
	key: CollectionIconName
	to: string
	label: string
	active: boolean
}

/** A navigation entry with pages of its own. On a phone the whole entry opens them; on a desktop it stays a link with an arrow next to it. */
export const NavGroup = ({ item, items, mobile = false }: { item: NavItem; items: NavItem[]; mobile?: boolean }) => {
	const { t } = useTranslation()
	const { key } = useLocation()
	const [open, setOpen] = useState(false)
	const root = useRef<HTMLDivElement>(null),
		trigger = useRef<HTMLButtonElement>(null),
		id = useId()
	useEffect(() => setOpen(false), [key])
	useEffect(() => {
		if (!open) return
		const outside = (event: PointerEvent) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false)
		}
		document.addEventListener('pointerdown', outside)
		return () => document.removeEventListener('pointerdown', outside)
	}, [open])
	const active = items.some((child) => child.active)
	return (
		<div
			ref={root}
			className={`gdb-nav-group${active ? ' is-active' : ''}`}
			onBlur={(event) => {
				if (event.relatedTarget instanceof Node && !root.current?.contains(event.relatedTarget)) setOpen(false)
			}}
			onKeyDown={(event) => {
				if (event.key !== 'Escape' || !open) return
				event.preventDefault()
				setOpen(false)
				trigger.current?.focus()
			}}>
			{!mobile && (
				<Link to={item.to} className={`app-header__nav-link${active ? ' is-active' : ''}`} aria-current={item.active ? 'page' : undefined}>
					<CollectionIcon name={item.key} />
					<span>{item.label}</span>
				</Link>
			)}
			<button
				ref={trigger}
				type='button'
				className='gdb-nav-group__toggle'
				aria-expanded={open}
				aria-controls={open ? id : undefined}
				aria-label={mobile ? undefined : t('gallery.nav.openMenu', { name: item.label })}
				onClick={() => setOpen((value) => !value)}>
				{mobile && (
					<>
						<CollectionIcon name={item.key} />
						<span>{item.label}</span>
					</>
				)}
				<CollectionIcon className='gdb-icon gdb-nav-group__arrow' name={mobile ? 'up' : 'down'} />
			</button>
			{open && (
				<div id={id} className='gdb-nav-group__menu'>
					{items.map((child) => (
						<Link key={child.to} to={child.to} aria-current={child.active ? 'page' : undefined} onClick={() => setOpen(false)}>
							<CollectionIcon name={child.key} />
							{child.label}
						</Link>
					))}
				</div>
			)}
		</div>
	)
}
