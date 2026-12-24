import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import './SavingNotice.scss'

/** The API keeps retrying a busy database for half a minute; after this long, say so. */
export const BUSY_NOTICE_MS = 5000

/** Floats over the page, so mounting it while a save runs moves nothing. */
/** slowOnly: for controls that already say they are saving. */
export const SavingNotice = ({ slowOnly = false }: { slowOnly?: boolean }) => {
	const { t } = useTranslation()
	const [slow, setSlow] = useState(false)
	const anchor = useRef<HTMLSpanElement>(null)
	const [layer, setLayer] = useState<Element | null>(null)
	useEffect(() => {
		// Inside an open dialog the notice must join its layer, or the dialog covers it.
		setLayer(anchor.current?.closest('dialog[open]')?.querySelector('[data-gdb-modal-layer]') ?? document.body)
		const timer = setTimeout(() => setSlow(true), BUSY_NOTICE_MS)
		return () => clearTimeout(timer)
	}, [])
	return (
		<>
			<span ref={anchor} hidden />
			{layer &&
				(slow || !slowOnly) &&
				createPortal(
					<div className='gdb-saving-notice' role='status'>
						{t(slow ? 'gallery.common.busyStillTrying' : 'common.saving')}
					</div>,
					layer
				)}
		</>
	)
}
