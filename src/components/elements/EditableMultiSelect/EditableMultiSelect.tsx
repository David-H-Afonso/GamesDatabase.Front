import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CollectionIcon } from '@/components/Collection/CollectionIcon'
import { SaveFailure } from '@/components/elements/SaveFailure/SaveFailure'
import './EditableMultiSelect.scss'

interface Option {
	id: number
	name: string
	color?: string
}

interface EditableMultiSelectProps {
	label: string
	options: Option[]
	values: number[]
	/** A returned promise makes the selector show the saving and error states. */
	onChange: (values: number[]) => void | Promise<unknown>
	/** Names for selected values that are no longer among the options. */
	fallbackNames?: string[]
	/** Keeps saves of one field in order even if the menu hosting the selector is reopened. */
	saveKey?: string
	hideLabel?: boolean
	disabled?: boolean
	className?: string
}

const MAX_HEIGHT = 320
const CHIPS = 2

type Queue = { next: number[]; done: Promise<{ error: unknown } | null> }
const queues = new Map<string, Queue>()

export const EditableMultiSelect: React.FC<EditableMultiSelectProps> = ({
	label,
	options,
	values,
	onChange,
	fallbackNames = [],
	saveKey,
	hideLabel = false,
	disabled = false,
	className = '',
}) => {
	const { t } = useTranslation()
	const id = useId()
	const key = saveKey ?? id
	const [open, setOpen] = useState(false)
	const [pending, setPending] = useState<number[] | null>(() => queues.get(key)?.next ?? null)
	const [failure, setFailure] = useState<{ error: unknown } | null>(null)
	const root = useRef<HTMLDivElement>(null)
	const trigger = useRef<HTMLButtonElement>(null)
	const list = useRef<HTMLDivElement>(null)
	const mounted = useRef(true)

	const selected = pending ?? values
	const chosen = options.filter((option) => selected.includes(option.id))
	const unknown = selected.length - chosen.length
	const chips: Option[] = [
		...chosen,
		...(unknown > 0
			? fallbackNames
					.filter((name) => !options.some((option) => option.name === name))
					.slice(0, unknown)
					.map((name, index) => ({ id: -1 - index, name }))
			: []),
	]
	// Without a visible label the selector sits in a narrow column: one chip and the count.
	const limit = hideLabel ? 1 : CHIPS
	const summary = chips.map((option) => option.name).join(', ') || t('gallery.multiSelect.none')

	const settle = useCallback((done: Queue['done']) => {
		void done.then((result) => {
			if (!mounted.current) return
			// A rejected selection stays visible so it can be retried.
			if (!result) setPending(null)
			setFailure(result)
		})
	}, [])

	useEffect(() => {
		mounted.current = true
		const running = queues.get(key)
		if (running) settle(running.done)
		return () => {
			mounted.current = false
		}
	}, [key, settle])

	const toggle = (optionId: number) => {
		if (disabled) return
		const running = queues.get(key)
		const current = running?.next ?? selected
		const next = current.includes(optionId) ? current.filter((value) => value !== optionId) : [...current, optionId]
		setFailure(null)
		if (running) {
			// One request at a time: the running save picks up the latest selection.
			running.next = next
			setPending(next)
			return
		}
		save(next)
	}

	const save = (next: number[]) => {
		setFailure(null)
		const result = onChange(next)
		if (!(result instanceof Promise)) return
		const queue: Queue = { next, done: Promise.resolve(null) }
		queues.set(key, queue)
		setPending(next)
		queue.done = (async () => {
			let sent = next
			try {
				await result
				while (sent !== queue.next) {
					sent = queue.next
					await onChange(sent)
				}
				return null
			} catch (error) {
				console.error('Error saving selection:', error)
				return { error }
			} finally {
				queues.delete(key)
			}
		})()
		settle(queue.done)
	}

	const close = (restoreFocus: boolean) => {
		setOpen(false)
		if (restoreFocus) trigger.current?.focus({ preventScroll: true })
	}

	// The list sits in the top layer, so no menu, dialog or navigation bar can clip it.
	const place = useCallback((event?: Event) => {
		const panel = list.current
		// Scrolling the list itself moves nothing, and measuring again would reset it.
		if (event && panel && event.target === panel) return
		const rect = trigger.current?.getBoundingClientRect()
		if (!panel || !rect) return
		const viewport = document.documentElement.clientWidth || window.innerWidth
		const width = Math.min(Math.max(rect.width, 240), viewport - 24)
		panel.style.width = `${width}px`
		panel.style.left = `${Math.max(12, Math.min(rect.left, viewport - width - 12))}px`
		const scrolled = panel.scrollTop
		panel.style.maxHeight = ''
		const below = window.innerHeight - rect.bottom - 18
		const above = rect.top - 18
		const up = below < Math.min(panel.scrollHeight, MAX_HEIGHT) && above > below
		panel.style.maxHeight = `${Math.max(96, Math.min(MAX_HEIGHT, up ? above : below))}px`
		panel.style.top = up ? 'auto' : `${rect.bottom + 6}px`
		panel.style.bottom = up ? `${window.innerHeight - rect.top + 6}px` : 'auto'
		panel.scrollTop = scrolled
	}, [])

	useLayoutEffect(() => {
		const panel = list.current
		if (!open || !panel) return
		if (panel.popover) panel.showPopover?.()
		place()
		;(panel.querySelector<HTMLElement>('[aria-selected="true"]') ?? panel.querySelector<HTMLElement>('[role="option"]'))?.focus({ preventScroll: false })
	}, [open, place])

	useEffect(() => {
		if (!open) return
		const outside = (event: PointerEvent) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false)
		}
		document.addEventListener('pointerdown', outside)
		window.addEventListener('resize', place)
		window.addEventListener('scroll', place, true)
		return () => {
			document.removeEventListener('pointerdown', outside)
			window.removeEventListener('resize', place)
			window.removeEventListener('scroll', place, true)
		}
	}, [open, place])

	const onKeyDown = (event: React.KeyboardEvent) => {
		if (!open) {
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
				event.preventDefault()
				setOpen(true)
			}
			return
		}
		if (event.key === 'Escape') {
			// Only the selector closes: the menu or editor around it stays open.
			event.preventDefault()
			event.stopPropagation()
			close(true)
			return
		}
		if (event.key === 'Tab') {
			// Continue tabbing from the trigger, the logical position of the list.
			close(true)
			return
		}
		const items = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
		const index = items.indexOf(document.activeElement as HTMLElement)
		const target =
			event.key === 'ArrowDown'
				? items[(index + 1) % items.length]
				: event.key === 'ArrowUp'
					? items[(index <= 0 ? items.length : index) - 1]
					: event.key === 'Home'
						? items[0]
						: event.key === 'End'
							? items[items.length - 1]
							: undefined
		if (target) {
			event.preventDefault()
			target.focus()
		} else if ((event.key === 'Enter' || event.key === ' ') && index >= 0) {
			event.preventDefault()
			toggle(options[index].id)
		}
	}

	return (
		<div
			ref={root}
			className={`gdb-picker ${className}`}
			onClick={(event) => event.stopPropagation()}
			onKeyDown={onKeyDown}
			onBlur={(event) => {
				if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
			}}>
			<span id={`${id}-label`} className={hideLabel ? 'sr-only' : 'gdb-picker__label'}>
				{label}
			</span>
			<button
				type='button'
				ref={trigger}
				id={`${id}-trigger`}
				className='gdb-picker__trigger'
				aria-haspopup='listbox'
				aria-expanded={open}
				aria-controls={open ? `${id}-list` : undefined}
				aria-labelledby={`${id}-label ${id}-value`}
				disabled={disabled}
				title={chips.length ? summary : undefined}
				onClick={() => setOpen((value) => !value)}>
				<span id={`${id}-value`} className='sr-only'>
					{summary}
				</span>
				<span className='gdb-picker__value' aria-hidden='true'>
					{chips.length === 0 && <span className='gdb-picker__none'>{t('gallery.multiSelect.none')}</span>}
					{chips.slice(0, limit).map((option) => (
						<span key={option.id} className='gdb-picker__chip'>
							{option.color && <i style={{ background: option.color }} />}
							<span>{option.name}</span>
						</span>
					))}
					{chips.length > limit && <span className='gdb-picker__more'>+{chips.length - limit}</span>}
				</span>
				<CollectionIcon name='down' />
			</button>
			{pending && !failure && (
				<span className='gdb-picker__saving' role='status'>
					{t('gallery.multiSelect.saving')}
				</span>
			)}
			{failure && <SaveFailure error={failure.error} onRetry={() => save(selected)} />}
			{open && (
				<div
					ref={list}
					id={`${id}-list`}
					popover={'showPopover' in HTMLElement.prototype ? 'manual' : undefined}
					className='gdb-picker__list'
					role='listbox'
					aria-multiselectable='true'
					aria-labelledby={`${id}-label`}>
					{options.map((option) => {
						const isSelected = selected.includes(option.id)
						return (
							<div key={option.id} role='option' aria-selected={isSelected} tabIndex={-1} className='gdb-picker__option' onClick={() => toggle(option.id)}>
								<span className='gdb-picker__check' aria-hidden='true'>
									{isSelected && <CollectionIcon name='check' />}
								</span>
								{option.color && <i style={{ background: option.color }} aria-hidden='true' />}
								<span>{option.name}</span>
							</div>
						)
					})}
				</div>
			)}
		</div>
	)
}
