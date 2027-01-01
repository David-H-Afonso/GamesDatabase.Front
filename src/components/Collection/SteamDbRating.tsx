import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { steamService } from '@/services/SteamService/SteamService'
import { CollectionIcon } from './CollectionIcon'

type Result = { outcome: 'done' | 'tooFew' | 'failed'; count: number }

/** Calculates the rating when asked. It only fills the form: the game is saved as usual. */
export const SteamDbRating = ({ appId, onRating }: { appId: number; onRating: (rating: number) => void }) => {
	const { t } = useTranslation()
	const [busy, setBusy] = useState(false)
	const [result, setResult] = useState<Result | null>(null)
	const request = useRef<AbortController | null>(null)
	useEffect(() => () => request.current?.abort(), [])

	const calculate = async () => {
		if (busy) return
		const controller = new AbortController()
		request.current = controller
		setBusy(true)
		setResult(null)
		try {
			const { rating, reviewCount } = await steamService.getSteamDbRating(appId, controller.signal)
			if (controller.signal.aborted) return
			if (rating !== null) onRating(rating)
			setResult({ outcome: rating === null ? 'tooFew' : 'done', count: reviewCount })
		} catch {
			if (!controller.signal.aborted) setResult({ outcome: 'failed', count: 0 })
		} finally {
			if (!controller.signal.aborted) setBusy(false)
		}
	}

	return (
		<div className='gdb-editor-rating'>
			<button type='button' className='gdb-text-button' aria-disabled={busy || undefined} onClick={() => void calculate()}>
				<CollectionIcon name='refresh' />
				{t(busy ? 'gallery.detail.steamDb.calculating' : 'gallery.detail.steamDb.calculate')}
			</button>
			{result && (
				<p className={result.outcome === 'failed' ? 'gdb-error' : 'gdb-hint'} role={result.outcome === 'failed' ? 'alert' : 'status'}>
					{t(`gallery.detail.steamDb.${result.outcome}`, { count: result.count })}
				</p>
			)}
		</div>
	)
}
