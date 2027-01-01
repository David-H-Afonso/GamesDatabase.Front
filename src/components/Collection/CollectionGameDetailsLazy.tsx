import { Suspense, type ComponentProps } from 'react'
import { lazyPart } from '@/utils/lazyPart'

const Details = lazyPart(() => import('./CollectionGameDetails').then((module) => ({ default: module.CollectionGameDetails })))
type Props = ComponentProps<(typeof import('./CollectionGameDetails'))['CollectionGameDetails']>

/** Load the existing Steam, Replay, History and provider tooling only when a game is opened. */
export const CollectionGameDetails = (props: Props) => (
	<Suspense fallback={null}>
		<Details {...props} />
	</Suspense>
)
