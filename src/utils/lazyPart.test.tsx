import { Component, Suspense, type ReactNode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { isOutdated, reloadOnce } from './appVersion'
import { lazyPart } from './lazyPart'

vi.mock('./appVersion', () => ({ isOutdated: vi.fn(), reloadOnce: vi.fn() }))

class Boundary extends Component<{ children: ReactNode }, { message?: string }> {
	state: { message?: string } = {}
	static getDerivedStateFromError = (error: Error) => ({ message: error.message })
	render = () => this.state.message ?? this.props.children
}
const missing = () => Promise.reject(new Error('Unable to preload CSS for /assets/Details-old.css'))
const show = (Part: React.ComponentType) =>
	render(
		<Boundary>
			<Suspense fallback='loading'>
				<Part />
			</Suspense>
		</Boundary>
	)

beforeEach(() => {
	vi.mocked(isOutdated).mockResolvedValue(true)
	vi.mocked(reloadOnce).mockReset().mockReturnValue(true)
})

it('loads the new version instead of failing when an update removed the file', async () => {
	show(lazyPart(missing))
	await waitFor(() => expect(reloadOnce).toHaveBeenCalledTimes(1))
	expect(screen.getByText('loading')).toBeInTheDocument()
})

it('shows the error when there is no new version', async () => {
	vi.mocked(isOutdated).mockResolvedValue(false)
	vi.spyOn(console, 'error').mockImplementation(() => {})
	show(lazyPart(missing))
	expect(await screen.findByText(/Unable to preload CSS/)).toBeInTheDocument()
	expect(reloadOnce).not.toHaveBeenCalled()
})

it('shows the error when reloading did not solve it', async () => {
	vi.mocked(reloadOnce).mockReturnValue(false)
	vi.spyOn(console, 'error').mockImplementation(() => {})
	show(lazyPart(missing))
	expect(await screen.findByText(/Unable to preload CSS/)).toBeInTheDocument()
})
