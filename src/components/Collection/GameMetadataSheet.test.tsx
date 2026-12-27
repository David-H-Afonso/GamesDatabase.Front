import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import i18n from '@/i18n'
import type { Game } from '@/models/api/Game'
import { GameMetadataSheet } from './GameMetadataSheet'

const mocks = vi.hoisted(() => ({ preview: vi.fn(), apply: vi.fn(), applyJob: vi.fn(), keepJob: vi.fn(), preference: vi.fn() }))
vi.mock('@/services/GamesService/GameMetadataService', () => ({
	previewGameMetadata: mocks.preview,
	applyGameMetadata: mocks.apply,
	setMetadataArtworkPreference: mocks.preference,
}))
vi.mock('@/services/GamesService/MetadataAutofillJobService', () => ({ applyMetadataJobReview: mocks.applyJob, keepMetadataJobItem: mocks.keepJob }))

const game = createGame({
	id: 51,
	name: 'Hollow Knight',
	steamAppId: null,
	developer: '',
	released: '2017-01-01',
	critic: null,
	story: null,
	completion: null,
	logo: '',
	hero: '',
	cover: '',
} as unknown as Partial<Game>)
const steamUrl = 'https://store.steampowered.com/app/367520/'
const dekuUrl = 'https://www.dekudeals.com/items/hollow-knight'
const steam = { source: 'steam', name: 'Hollow Knight', url: steamUrl, steamAppId: 367520, releaseYear: 2017, platforms: ['PC'] }
const deku = { source: 'dekudeals', name: 'Hollow Knight', url: dekuUrl, dekuDealsSlug: 'hollow-knight' }
const found = { name: 'Hollow Knight', releaseYear: 2017, platforms: ['PC', 'Nintendo Switch'], selected: true, sources: [steam, deku] }
const other = {
	name: 'Hollow Knight: Silksong',
	releaseYear: 2025,
	platforms: ['PC'],
	selected: false,
	sources: [
		{ ...steam, name: 'Hollow Knight: Silksong', url: 'https://store.steampowered.com/app/1030300/', steamAppId: 1030300 },
		{ ...deku, url: `${dekuUrl}-silksong`, dekuDealsSlug: 'hollow-knight-silksong' },
	],
}
const art = (assetId: string) => ({
	assetId,
	role: 'cover' as const,
	steamGridDbId: 900,
	value: `https://cdn2.steamgriddb.com/grid/${assetId}.png`,
	source: 'steamgriddb',
	url: 'https://www.steamgriddb.com/game/900',
	width: 600,
	height: 900,
	selectionToken: `signed-${assetId}`,
})
const fields = [
	{ field: 'name', current: 'Hollow Knight', value: 'Hollow Knight', source: 'steam', url: steamUrl, unchanged: true },
	{ field: 'developer', current: null, value: 'Team Cherry', source: 'steam', url: steamUrl },
	{ field: 'released', current: '2017-01-01', value: '2017-02-24', source: 'steam', url: steamUrl },
	{ field: 'story', current: null, value: 27, source: 'dekudeals', url: dekuUrl, sourceHours: 26.5 },
]
const preview = { overwrite: true, reviewVersion: 2, token: 'fixture-review', matches: [], candidates: [found, other], notices: [] as string[], fields }
const withCover = {
	...preview,
	fields: [...fields, { field: 'cover', current: '', value: art('a1').value, source: 'steamgriddb', url: art('a1').url }],
	artworkOptions: { cover: [art('a1'), art('b2')] },
}
const lookup = { reviewVersion: 2, unified: true, overwrite: true, includeArtwork: true, includeDurations: true, includeCritic: true, artworkProvider: 'all' }
/** Every new search asks for the facts alone before its images. */
const factsLookup = { ...lookup, includeArtwork: false }
const receipt = (names: string[], values: Partial<Game>) => ({ game: { ...game, ...values }, appliedFields: names })
const box = (name: RegExp) => screen.getByRole('checkbox', { name })
const lastLookup = () => mocks.preview.mock.calls[mocks.preview.mock.calls.length - 1][1]
const open = async (response: unknown = preview, props: Partial<Parameters<typeof GameMetadataSheet>[0]> = {}) => {
	mocks.preview.mockResolvedValue(response)
	const onClose = vi.fn()
	renderWithProviders(<GameMetadataSheet game={game} onClose={onClose} {...props} />)
	await waitFor(() => expect(screen.queryByText(/Looking in Steam|Looking for images/)).not.toBeInTheDocument())
	return onClose
}

describe('filling a game is one lookup, one review and one save', () => {
	beforeEach(async () => {
		Object.values(mocks).forEach((mock) => mock.mockReset())
		await i18n.changeLanguage('en')
	})

	it('looks up at once and preselects only what the game is missing', async () => {
		await open()
		expect(mocks.preview.mock.calls.map((call) => call[1])).toEqual([factsLookup, lookup])
		expect(mocks.apply).not.toHaveBeenCalled()
		expect(box(/Developer.*Team Cherry/)).toBeChecked()
		expect(box(/Release date/)).not.toBeChecked()
		expect(screen.queryByRole('checkbox', { name: /Title/ })).not.toBeInTheDocument()
		expect(screen.getByText('Already matches: Title.')).toBeVisible()
		expect(screen.getByText(/The source says 26.5 h/)).toBeVisible()
		expect(screen.getByRole('button', { name: 'Save 2 fields' })).toBeEnabled()
	})

	it('shows the facts before the images, keeps what the user changes meanwhile and then adds the images', async () => {
		let answer: (value: unknown) => void = () => undefined
		mocks.preview.mockResolvedValueOnce(preview).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		expect(await screen.findByText(/Looking for images/)).toBeVisible()
		expect(screen.queryByText(/No source has: .*Cover/)).not.toBeInTheDocument()
		await userEvent.click(box(/Main story/))
		expect(screen.getByRole('button', { name: 'Save 1 field' })).toBeEnabled()
		await act(async () => answer(withCover))
		expect(screen.queryByText(/Looking for images/)).not.toBeInTheDocument()
		expect(screen.getByRole('radio', { name: /option 1 of 2/ })).toBeChecked()
		expect(box(/Main story/)).not.toBeChecked()
		expect(screen.getByRole('button', { name: 'Save 2 fields' })).toBeEnabled()
	})

	it('replaces everything that differs in one step, images included, and goes back to only what is missing', async () => {
		const current = 'https://cdn2.steamgriddb.com/grid/mine.png'
		await open({ ...withCover, fields: withCover.fields.map((field) => (field.field === 'cover' ? { ...field, current } : field)) }, { game: { ...game, cover: current } })
		const covers = within(screen.getByRole('group', { name: 'Cover' }))
		expect(screen.getByRole('radio', { name: 'Only what is missing' })).toBeChecked()
		await userEvent.click(screen.getByRole('radio', { name: 'Replace too' }))
		expect(box(/Release date/)).toBeChecked()
		expect(covers.getByRole('radio', { name: /option 1 of 2/ })).toBeChecked()
		expect(screen.getByRole('button', { name: 'Save 4 fields' })).toBeEnabled()
		await userEvent.click(screen.getByRole('radio', { name: 'Only what is missing' }))
		expect(box(/Release date/)).not.toBeChecked()
		expect(covers.getByRole('radio', { name: /Current/ })).toBeChecked()
		expect(screen.getByRole('button', { name: 'Save 2 fields' })).toBeEnabled()
	})

	it('replacing never swaps the recommended image for a lesser alternative', async () => {
		const current = art('a1').value
		await open({ ...withCover, fields: withCover.fields.map((field) => (field.field === 'cover' ? { ...field, current } : field)) }, { game: { ...game, cover: current } })
		await userEvent.click(screen.getByRole('radio', { name: 'Replace too' }))
		expect(within(screen.getByRole('group', { name: 'Cover' })).getByRole('radio', { name: /Current/ })).toBeChecked()
		expect(screen.getByRole('button', { name: 'Save 3 fields' })).toBeEnabled()
	})

	it('replace chosen while everything is still loading applies to the facts and then to the images', async () => {
		const answers: ((value: unknown) => void)[] = []
		mocks.preview.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
		const current = 'https://cdn2.steamgriddb.com/grid/mine.png'
		renderWithProviders(<GameMetadataSheet game={{ ...game, cover: current }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('radio', { name: 'Replace too' }))
		await act(async () => answers[0](preview))
		expect(box(/Release date/)).toBeChecked()
		await act(async () => answers[1]({ ...withCover, fields: withCover.fields.map((field) => (field.field === 'cover' ? { ...field, current } : field)) }))
		expect(screen.getByRole('radio', { name: /option 1 of 2/ })).toBeChecked()
	})

	it('saving before the images arrive cancels them and saves the facts', async () => {
		mocks.preview.mockResolvedValueOnce(preview).mockImplementationOnce(() => new Promise(() => undefined))
		mocks.apply.mockResolvedValue(receipt(['developer', 'story'], { developer: 'Team Cherry', story: 27 }))
		const onClose = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={onClose} />)
		await screen.findByText(/Looking for images/)
		await userEvent.click(screen.getByRole('button', { name: 'Save 2 fields' }))
		expect((mocks.preview.mock.calls[1][2] as AbortSignal).aborted).toBe(true)
		await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
	})

	it('failed images never hide the facts and can be tried again', async () => {
		mocks.preview.mockResolvedValueOnce(preview).mockRejectedValueOnce(new Error('offline'))
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		expect(await screen.findByText(/images could not be looked up/)).toBeVisible()
		expect(screen.getByRole('button', { name: 'Save 2 fields' })).toBeEnabled()
		mocks.preview.mockResolvedValue(withCover)
		await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
		expect(await screen.findByRole('radio', { name: /option 1 of 2/ })).toBeChecked()
		expect(box(/Developer/)).toBeChecked()
	})

	it('replaces an existing value only when it is checked, and saves exactly the selection', async () => {
		mocks.apply.mockResolvedValue(receipt(['developer', 'released'], { developer: 'Team Cherry', released: '2017-02-24' }))
		const onClose = await open()
		await userEvent.click(box(/Main story/))
		await userEvent.click(box(/Release date/))
		await userEvent.click(screen.getByRole('button', { name: 'Save 2 fields' }))
		expect(mocks.apply).toHaveBeenCalledWith(51, 'fixture-review', ['developer', 'released'], expect.any(AbortSignal), {})
		await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
	})

	it('says which game it is and links every source that contributed', async () => {
		await open()
		const match = screen.getByRole('region', { name: 'Game found' })
		expect(within(match).getByText('2017 · PC, Nintendo Switch')).toBeVisible()
		expect(within(match).getByRole('link', { name: 'Steam' })).toHaveAttribute('href', steamUrl)
		expect(within(match).getByRole('link', { name: 'Deku Deals' })).toHaveAttribute('href', dekuUrl)
	})

	it('changes the game once for every source and returns the keyboard to the match', async () => {
		await open()
		await userEvent.click(screen.getByRole('button', { name: 'Not this one' }))
		mocks.preview.mockResolvedValue({ ...preview, candidates: [{ ...other, selected: true }] })
		await userEvent.click(screen.getByRole('button', { name: /Silksong/ }))
		expect(lastLookup()).toEqual({ ...lookup, searchName: 'Hollow Knight: Silksong', steamAppId: 1030300, dekuDealsSlug: 'hollow-knight-silksong' })
		await waitFor(() => expect(screen.getByRole('button', { name: 'Not this one' })).toHaveFocus())
		expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
	})

	it('opens the search by itself when no game is certain, and searches another title', async () => {
		await open({ ...preview, token: null, fields: [], candidates: [{ ...found, selected: false }, other], notices: ['chooseDurationIdentity'] })
		expect(screen.getByText('Several games could match. Which one is yours?')).toBeVisible()
		expect(screen.getByRole('button', { name: 'Nothing selected' })).toBeDisabled()
		const input = screen.getByRole('searchbox', { name: /Search with another title/ })
		await userEvent.clear(input)
		await userEvent.type(input, ' Silksong {Enter}')
		expect(lastLookup()).toEqual({ ...lookup, searchName: 'Silksong' })
	})

	it('never offers another App ID for a linked game and confirms a Deku Deals page explicitly', async () => {
		const onlyDeku = { ...other, name: 'Hollow Knight Voidheart', sources: [other.sources[1]] }
		await open({ ...preview, candidates: [found, other, onlyDeku], notices: ['editionMismatch'] }, { game: { ...game, steamAppId: 367520 } })
		await userEvent.click(screen.getByRole('button', { name: 'Not this one' }))
		expect(screen.getByRole('button', { name: /Silksong.*another Steam App ID/ })).toBeDisabled()
		await userEvent.click(screen.getByRole('button', { name: /Voidheart/ }))
		expect(lastLookup()).toEqual({ ...lookup, searchName: 'Hollow Knight Voidheart', dekuDealsSlug: 'hollow-knight-silksong', confirmDekuDeals: true })
	})

	it('settles only the Deku Deals page without losing the Steam game', async () => {
		await open({
			...preview,
			candidates: [
				{ ...found, sources: [steam] },
				{ ...other, sources: [other.sources[1]] },
			],
			notices: ['chooseDurationIdentity'],
		})
		await userEvent.click(within(screen.getByText(/Which one is your game/).closest('section')!).getByRole('button'))
		expect(lastLookup()).toEqual({ ...lookup, steamAppId: 367520, dekuDealsSlug: 'hollow-knight-silksong', confirmDekuDeals: true })
	})

	it('shows every image at once, preselects the first only when there is none, and saves the chosen asset', async () => {
		mocks.apply.mockResolvedValue(receipt(['developer', 'story', 'cover'], { developer: 'Team Cherry', story: 27, cover: art('b2').value }))
		const onClose = await open(withCover)
		const covers = within(screen.getByRole('group', { name: 'Cover' }))
		expect(covers.getAllByRole('radio')).toHaveLength(3)
		expect(covers.getByRole('radio', { name: /option 1 of 2/ })).toBeChecked()
		await userEvent.click(covers.getByRole('radio', { name: /option 2 of 2/ }))
		expect(covers.getByText('600 × 900 px')).toBeVisible()
		await userEvent.click(screen.getByRole('button', { name: 'Save 3 fields' }))
		expect(mocks.apply).toHaveBeenCalledWith(51, 'fixture-review', ['developer', 'story', 'cover'], expect.any(AbortSignal), { cover: 'b2' })
		await waitFor(() => expect(onClose).toHaveBeenCalled())
	})

	it('keeps an existing image selected and never lists it twice', async () => {
		const current = art('a1').value
		await open({ ...withCover, fields: withCover.fields.map((field) => (field.field === 'cover' ? { ...field, current } : field)) }, { game: { ...game, cover: current } })
		const covers = within(screen.getByRole('group', { name: 'Cover' }))
		expect(covers.getAllByRole('radio')).toHaveLength(2)
		expect(covers.getByRole('radio', { name: /Current/ })).toBeChecked()
		expect(screen.getByRole('button', { name: 'Save 2 fields' })).toBeEnabled()
	})

	it('hides an image for the account, unselects it and can undo it', async () => {
		mocks.preference.mockResolvedValue(true)
		await open(withCover)
		await userEvent.click(screen.getByRole('button', { name: /show again/ }))
		expect(mocks.preference).toHaveBeenCalledWith(51, 'signed-a1', true)
		const covers = within(screen.getByRole('group', { name: 'Cover' }))
		await waitFor(() => expect(covers.getAllByRole('radio')).toHaveLength(2))
		expect(covers.getByRole('radio', { name: /Leave empty/ })).toBeChecked()
		await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
		await waitFor(() => expect(covers.getByRole('radio', { name: /option 1 of 2/ })).toBeChecked())
		expect(mocks.apply).not.toHaveBeenCalled()
	})

	it('a failed image preference changes nothing', async () => {
		mocks.preference.mockRejectedValue(new Error('offline'))
		await open(withCover)
		await userEvent.click(screen.getByRole('button', { name: /show again/ }))
		expect(await screen.findByRole('alert')).toBeVisible()
		expect(screen.getByRole('radio', { name: /option 1 of 2/ })).toBeChecked()
	})

	it('looks for wordmarks without losing the current selection', async () => {
		const logo = { ...art('111'), role: 'logo' as const, value: 'https://cdn2.steamgriddb.com/icon/111.png' }
		const withLogo = { ...preview, fields: [...fields, { field: 'logo', current: '', value: logo.value, source: 'steamgriddb', url: logo.url }], artworkOptions: { logo: [logo] } }
		await open(withLogo)
		await userEvent.click(box(/Developer/))
		await userEvent.click(screen.getByRole('button', { name: 'Find wordmarks' }))
		expect(lastLookup()).toEqual({ ...lookup, includeArtworkWordmarks: true })
		await waitFor(() => expect(screen.queryByRole('button', { name: 'Find wordmarks' })).not.toBeInTheDocument())
		expect(box(/Developer/)).not.toBeChecked()
		expect(screen.getByRole('radio', { name: /option 1 of 1/ })).toBeChecked()
	})

	it('a changed game keeps the review open, and refreshing keeps only identical suggestions', async () => {
		mocks.apply.mockRejectedValue({ status: 409 })
		const onClose = await open()
		await userEvent.click(screen.getByRole('button', { name: 'Save 2 fields' }))
		expect(await screen.findByRole('alert')).toHaveTextContent('changed while you were reviewing')
		expect(onClose).not.toHaveBeenCalled()
		mocks.preview.mockResolvedValue({ ...preview, token: 'second', fields: fields.map((field) => (field.field === 'story' ? { ...field, value: 30, sourceHours: 30 } : field)) })
		await userEvent.click(screen.getByRole('button', { name: 'Refresh review' }))
		expect(lastLookup()).toEqual({ ...lookup, refresh: true })
		await waitFor(() => expect(box(/Main story/)).not.toBeChecked())
		expect(box(/Developer/)).toBeChecked()
	})

	it('asks to refresh when the review expires and writes nothing', async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true })
		try {
			await open({ ...preview, reviewExpiresInSeconds: 5 })
			// Flush the effect that starts the expiry timer before moving the clock.
			await act(async () => {})
			act(() => vi.advanceTimersByTime(6000))
			expect(screen.getByRole('alert')).toHaveTextContent('expired')
			expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
			expect(mocks.apply).not.toHaveBeenCalled()
		} finally {
			vi.useRealTimers()
		}
	})

	it.each([
		[{ status: 429 }, 'Too many lookups'],
		[new Error('offline'), 'did not work'],
	])('explains a failed lookup and lets the user try again', async (reason, text) => {
		mocks.preview.mockRejectedValueOnce(reason)
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		expect(await screen.findByRole('alert')).toHaveTextContent(text)
		mocks.preview.mockResolvedValue(preview)
		await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
		expect(await screen.findByRole('checkbox', { name: /Developer/ })).toBeChecked()
	})

	it('a failed second lookup keeps the review that was already on screen', async () => {
		await open()
		mocks.preview.mockRejectedValue(new Error('offline'))
		await userEvent.click(screen.getByRole('button', { name: 'Not this one' }))
		await userEvent.click(screen.getByRole('button', { name: /Silksong/ }))
		expect(await screen.findByRole('alert')).toHaveTextContent('did not work')
		expect(screen.getByRole('button', { name: 'Save 2 fields' })).toBeEnabled()
	})

	it('names a source that did not answer only when something is missing', async () => {
		await open({ ...preview, notices: ['durationSourceUnavailable', 'criticSourceUnavailable'] })
		expect(screen.getByText('No answer from: Deku Deals.')).toBeVisible()
		expect(screen.getByText(/No source has: .*Critic/)).toBeVisible()
	})

	it('closing aborts the lookup and ignores its late answer', async () => {
		let answer: (value: unknown) => void = () => undefined
		mocks.preview.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
		const { unmount } = renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		const signal = mocks.preview.mock.calls[0][2] as AbortSignal
		unmount()
		expect(signal.aborted).toBe(true)
		await act(async () => answer(preview))
		expect(mocks.apply).not.toHaveBeenCalled()
	})

	it('cannot be dismissed or repeated while a save is pending, and a false receipt is not a success', async () => {
		let answer: (value: unknown) => void = () => undefined
		mocks.apply.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
		const onClose = await open()
		const save = screen.getByRole('button', { name: 'Save 2 fields' })
		fireEvent.click(save)
		fireEvent.click(save)
		expect(mocks.apply).toHaveBeenCalledOnce()
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
		await act(async () => answer(receipt(['developer', 'story'], { developer: 'Someone else', story: 27 })))
		expect(await screen.findByRole('alert')).toBeVisible()
		expect(onClose).not.toHaveBeenCalled()
		expect(box(/Developer/)).toBeChecked()
	})

	it('never renders an unsafe provenance or critic link', async () => {
		const critic = {
			field: 'critic',
			current: null,
			value: 90,
			source: 'dekudeals',
			url: 'javascript:alert(1)',
			criticProvider: 'Metacritic',
			criticUrl: 'https://evil.example/game/x/',
			criticScope: 'listed-platform',
		}
		await open({ ...preview, fields: [critic], candidates: [found] })
		const row = box(/90\/100 Metacritic/).closest('li')!
		expect(within(row).queryByRole('link')).not.toBeInTheDocument()
		expect(within(row).getByText('May be from another platform')).toBeVisible()
	})

	it.each([
		[{ source: 'wikipedia', criticScope: 'own-platform', criticProvider: 'Metacritic' }, "Your platform's score"],
		[{ source: 'dekudeals', criticScope: 'listed-platform', criticProvider: 'OpenCritic' }, 'Average of all platforms'],
	])('says whose score it is %#', async (evidence, text) => {
		const url = evidence.source === 'wikipedia' ? 'https://en.wikipedia.org/wiki/Hollow_Knight' : 'https://www.dekudeals.com/items/hollow-knight'
		await open({ ...preview, fields: [{ field: 'critic', current: null, value: 78, url, criticUrl: null, ...evidence }], candidates: [found] })
		const row = box(/78\/100/).closest('li')!
		expect(within(row).getByText(text)).toBeVisible()
		expect(within(row).getByRole('link')).toHaveAttribute('href', url)
	})

	it('works with an API that does not group candidates yet', async () => {
		await open({ ...preview, candidates: undefined, matches: [steam, deku] })
		expect(screen.getByRole('region', { name: 'Game found' })).toHaveTextContent('Hollow Knight')
	})

	it('is translated', async () => {
		await i18n.changeLanguage('es')
		mocks.preview.mockResolvedValue(withCover)
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		expect(await screen.findByText('Falta en tu ficha')).toBeVisible()
		expect(screen.getByText('Distinto de lo que tienes')).toBeVisible()
		expect(screen.getByRole('button', { name: 'Guardar 3 campos' })).toBeEnabled()
	})

	describe('inside a batch', () => {
		const job = () => ({ jobId: 'job-1', position: 1, total: 2, next: vi.fn(), resolved: vi.fn() })
		it('saves through the job and continues with the next pending game', async () => {
			mocks.applyJob.mockResolvedValue(receipt(['developer', 'story'], { developer: 'Team Cherry', story: 27 }))
			const jobReview = job()
			const onClose = await open(preview, { jobReview })
			await userEvent.click(screen.getByRole('button', { name: 'Save 2 fields' }))
			expect(mocks.applyJob).toHaveBeenCalledWith('job-1', 51, 'fixture-review', ['developer', 'story'], expect.any(AbortSignal), {})
			await waitFor(() => expect(jobReview.resolved).toHaveBeenCalledOnce())
			expect(onClose).not.toHaveBeenCalled()
		})
		it('can leave the game as it is, and says so when that fails', async () => {
			const jobReview = job()
			mocks.keepJob.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({})
			await open(preview, { jobReview })
			await userEvent.click(screen.getByRole('button', { name: 'Leave as it is' }))
			expect(await screen.findByRole('alert')).toHaveTextContent('still pending')
			await userEvent.click(screen.getByRole('button', { name: 'Leave as it is' }))
			await waitFor(() => expect(jobReview.resolved).toHaveBeenCalledOnce())
			expect(mocks.applyJob).not.toHaveBeenCalled()
		})
	})
})
