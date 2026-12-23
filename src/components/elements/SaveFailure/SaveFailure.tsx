import { useTranslation } from 'react-i18next'
import { saveErrorKey } from './saveErrorKey'
import './SaveFailure.scss'

interface Props {
	error: unknown
	/** Name of the value the user picked, when the control that holds it may be out of sight. */
	choice?: string
	onRetry: () => void
	disabled?: boolean
}

export const SaveFailure = ({ error, choice, onRetry, disabled }: Props) => {
	const { t } = useTranslation()
	return (
		<div className='gdb-error gdb-save-failure' role='alert' onClick={(event) => event.stopPropagation()}>
			<span>
				{t(saveErrorKey(error))}
				{choice && ` ${t('gallery.common.choiceKept', { value: choice })}`}
			</span>
			<button type='button' className='gdb-text-button' disabled={disabled} onClick={onRetry}>
				{t('gallery.common.retry')}
			</button>
		</div>
	)
}
