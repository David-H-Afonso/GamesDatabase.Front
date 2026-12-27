import { useEffect, useLayoutEffect, useRef } from 'react'
import { useNavigationType } from 'react-router-dom'

let last = 0

/** Going back to the list returns to where it was; opening it from the menu starts at the top. */
export function useKeptScroll(ready: boolean) {
	const back = useNavigationType() === 'POP'
	const done = useRef(false)
	useLayoutEffect(() => {
		if (!ready || done.current) return
		done.current = true
		if (back && last > 0) window.scrollTo(0, last)
	}, [ready, back])
	useEffect(() => {
		const remember = () => {
			if (done.current) last = window.scrollY
		}
		window.addEventListener('scroll', remember, { passive: true })
		return () => window.removeEventListener('scroll', remember)
	}, [])
}
