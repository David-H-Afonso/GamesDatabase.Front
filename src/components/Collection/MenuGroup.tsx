import { useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon, type CollectionIconName } from './CollectionIcon'
import { MenuPagesContext } from './menuPagesContext'
import './MenuGroup.scss'

/** Holds which part of a menu is open. The part takes the place of the menu, so it never grows. */
export const MenuPages = ({ children }: { children: ReactNode }) => {
	const [page, setPage] = useState<string | null>(null)
	const value = useMemo(() => ({ page, setPage }), [page])
	return <MenuPagesContext value={value}>{children}</MenuPagesContext>
}

interface GroupProps {
	id: string
	label: string
	icon?: CollectionIconName
	/** What is chosen now, shown at the end of the row. */
	value?: string
	color?: string
	disabled?: boolean
	children: ReactNode | ((back: () => void) => ReactNode)
}
/** A row that opens more options inside the same menu, with a way back. */
export const MenuGroup = ({ id, label, icon, value, color, disabled, children }: GroupProps) => {
	const { t } = useTranslation()
	const { page, setPage } = useContext(MenuPagesContext)
	const row = useRef<HTMLButtonElement>(null),
		content = useRef<HTMLDivElement>(null),
		wasOpen = useRef(false)
	const open = page === id
	const back = () => setPage(null)
	useLayoutEffect(() => {
		if (open) {
			const choices = content.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')
			;(content.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? choices?.[1] ?? choices?.[0])?.focus({ preventScroll: false })
		} else if (wasOpen.current) row.current?.focus({ preventScroll: true })
		wasOpen.current = open
	}, [open])
	if (!open)
		return (
			<button ref={row} type='button' className='gdb-menu-row' aria-haspopup='true' aria-expanded={false} disabled={disabled} onClick={() => setPage(id)}>
				{icon && <CollectionIcon name={icon} />}
				<span className='gdb-menu-row__label'>{label}</span>
				{value !== undefined && (
					<span className='gdb-menu-row__value'>
						{color && <i style={{ background: color }} aria-hidden='true' />}
						<span>{value}</span>
					</span>
				)}
				<CollectionIcon name='next' className='gdb-icon gdb-menu-row__chevron' />
			</button>
		)
	return (
		<div
			ref={content}
			className='gdb-menu-page'
			role='group'
			aria-label={label}
			onKeyDown={(event) => {
				if (event.key !== 'Escape' && event.key !== 'ArrowLeft') return
				event.preventDefault()
				event.stopPropagation()
				back()
			}}>
			<button type='button' className='gdb-menu-row gdb-menu-page__back' aria-label={`${t('gallery.common.back')}: ${label}`} onClick={back}>
				<CollectionIcon name='previous' />
				<span className='gdb-menu-row__label'>{label}</span>
			</button>
			<div className='gdb-menu-page__items'>{typeof children === 'function' ? children(back) : children}</div>
		</div>
	)
}

/** One of several values, with its colour and a mark on the current one. */
export const MenuChoice = ({ label, color, chosen, disabled, onChoose }: { label: string; color?: string; chosen: boolean; disabled?: boolean; onChoose: () => void }) => (
	<button type='button' className='gdb-menu-row' aria-pressed={chosen} disabled={disabled} onClick={onChoose}>
		{color && <i className='gdb-menu-row__dot' style={{ background: color }} aria-hidden='true' />}
		<span className='gdb-menu-row__label'>{label}</span>
		{chosen && <CollectionIcon name='check' />}
	</button>
)
