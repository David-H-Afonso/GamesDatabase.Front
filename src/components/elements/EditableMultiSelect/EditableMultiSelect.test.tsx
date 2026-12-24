import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import i18n from '@/i18n'
import { EditableMultiSelect } from './EditableMultiSelect'

const options = [
	{ id: 1, name: 'Solo', color: '#ff0000' },
	{ id: 2, name: 'Co-op', color: '#00ff00' },
	{ id: 3, name: 'Online', color: '#0000ff' },
]
const trigger = () => screen.getByRole('button', { name: /People/ })
const option = (name: string) => screen.getByRole('option', { name })
const deferred = () => {
	let resolve!: () => void, reject!: (error: Error) => void
	const promise = new Promise<void>((ok, fail) => {
		resolve = ok
		reject = fail
	})
	return { promise, resolve, reject }
}
const Draft = ({ onChange }: { onChange: (values: number[]) => void }) => {
	const [values, setValues] = useState<number[]>([])
	return (
		<EditableMultiSelect
			label='People'
			options={options}
			values={values}
			onChange={(next) => {
				setValues(next)
				onChange(next)
			}}
		/>
	)
}

describe('EditableMultiSelect', () => {
	it('names the field and its selection, with none, one, several and unknown values', () => {
		const { rerender } = render(<EditableMultiSelect label='People' options={options} values={[]} onChange={vi.fn()} />)
		expect(trigger()).toHaveAccessibleName(`People ${i18n.t('gallery.multiSelect.none')}`)
		rerender(<EditableMultiSelect label='People' options={options} values={[1]} onChange={vi.fn()} />)
		expect(trigger()).toHaveAccessibleName('People Solo')
		rerender(<EditableMultiSelect label='People' options={options} values={[1, 2, 3]} onChange={vi.fn()} />)
		expect(trigger()).toHaveAccessibleName('People Solo, Co-op, Online')
		// Like the single selects beside it: the names are plain text, cut with an ellipsis when long.
		expect(trigger()).toHaveTextContent('Solo, Co-op, Online')
		rerender(<EditableMultiSelect label='People' options={options} values={[1, 9]} fallbackNames={['Solo', 'Retired']} onChange={vi.fn()} />)
		expect(trigger()).toHaveAccessibleName('People Solo, Retired')
	})

	it('stays open while several options are checked and unchecked', async () => {
		const onChange = vi.fn()
		render(<Draft onChange={onChange} />)
		await userEvent.click(trigger())
		await userEvent.click(option('Solo'))
		await userEvent.click(option('Online'))
		await userEvent.click(option('Solo'))
		expect(onChange.mock.calls).toEqual([[[1]], [[1, 3]], [[3]]])
		expect(option('Online')).toHaveAttribute('aria-selected', 'true')
		expect(option('Solo')).toHaveAttribute('aria-selected', 'false')
	})

	it('shows a box in every option, checked or not, so several can be chosen', async () => {
		render(<EditableMultiSelect label='People' options={options} values={[2]} onChange={vi.fn()} />)
		await userEvent.click(trigger())
		for (const item of screen.getAllByRole('option')) expect(item.querySelector('.gdb-picker__box')).not.toBeNull()
		expect(option('Solo').querySelector('.gdb-picker__box svg')).toBeNull()
		expect(option('Co-op').querySelector('.gdb-picker__box svg')).not.toBeNull()
	})

	it('works from the keyboard and Escape closes only the list', async () => {
		const onChange = vi.fn(),
			onParentKey = vi.fn()
		render(
			<div onKeyDown={(event) => onParentKey(event.key)}>
				<Draft onChange={onChange} />
			</div>
		)
		trigger().focus()
		await userEvent.keyboard('{Enter}')
		expect(option('Solo')).toHaveFocus()
		await userEvent.keyboard('{ArrowDown} ')
		expect(onChange).toHaveBeenLastCalledWith([2])
		await userEvent.keyboard('{End}{Enter}')
		expect(onChange).toHaveBeenLastCalledWith([2, 3])
		onParentKey.mockClear()
		await userEvent.keyboard('{Escape}')
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
		expect(trigger()).toHaveFocus()
		expect(onParentKey).not.toHaveBeenCalled()
	})

	it('closes on an outside press', async () => {
		render(
			<>
				<Draft onChange={vi.fn()} />
				<button type='button'>Elsewhere</button>
			</>
		)
		await userEvent.click(trigger())
		fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
	})

	it('sends rapid presses one at a time without losing any, even after being reopened', async () => {
		const first = deferred()
		const onChange = vi.fn<(values: number[]) => Promise<void>>().mockReturnValueOnce(first.promise).mockResolvedValue(undefined)
		const view = () => <EditableMultiSelect label='People' options={options} values={[]} saveKey='rapid' onChange={onChange} />
		const { unmount } = render(view())
		await userEvent.click(trigger())
		await userEvent.click(option('Solo'))
		await userEvent.click(option('Co-op'))
		expect(onChange).toHaveBeenCalledTimes(1)
		expect(screen.getByRole('status')).toHaveTextContent(i18n.t('gallery.multiSelect.saving'))
		unmount()
		render(view())
		expect(trigger()).toHaveAccessibleName('People Solo, Co-op')
		await userEvent.click(trigger())
		await userEvent.click(option('Online'))
		expect(onChange).toHaveBeenCalledTimes(1)
		first.resolve()
		await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
		expect(onChange.mock.calls).toEqual([[[1]], [[1, 2, 3]]])
	})

	it('keeps the rejected selection and retries it', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const onChange = vi.fn<(values: number[]) => Promise<void>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
		render(<EditableMultiSelect label='People' options={options} values={[2]} onChange={onChange} />)
		await userEvent.click(trigger())
		await userEvent.click(option('Solo'))
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('gallery.common.saveError'))
		expect(trigger()).toHaveAccessibleName('People Solo, Co-op')
		await userEvent.click(screen.getByRole('button', { name: i18n.t('gallery.common.retry') }))
		await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
		expect(onChange.mock.calls).toEqual([[[2, 1]], [[2, 1]]])
	})
})
