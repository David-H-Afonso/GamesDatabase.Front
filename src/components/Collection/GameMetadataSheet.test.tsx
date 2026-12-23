import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import { artworkImageUrl } from '@/utils/artworkImage'
import i18n from '@/i18n'
import { GameMetadataSheet } from './GameMetadataSheet'

const mocks = vi.hoisted(() => ({ preview: vi.fn(), apply: vi.fn(), applyJob: vi.fn(), preference: vi.fn() }))
vi.mock('@/services/GamesService/GameMetadataService', () => ({
	previewGameMetadata: mocks.preview,
	applyGameMetadata: mocks.apply,
	setMetadataArtworkPreference: mocks.preference,
}))
vi.mock('@/services/GamesService/MetadataAutofillJobService', () => ({ applyMetadataJobReview: mocks.applyJob }))
const game = createGame({ id: 51, name: 'Hollow Knight' })
const preview = {
	overwrite: false,
	token: 'fixture-review-not-authentication',
	matches: [],
	notices: ['durationUnavailable'],
	fields: [
		{ field: 'developer', current: null, value: 'Team Cherry', source: 'steam', url: 'https://store.steampowered.com/app/367520/' },
		{ field: 'released', current: null, value: '2017-02-24', source: 'steam', url: 'https://store.steampowered.com/app/367520/' },
	],
}
const lookup = { overwrite: false, includeArtwork: true, includeDurations: true, includeCritic: true, reviewVersion: 2, artworkProvider: 'steamgriddb' }
const optionA = {
	assetId: '111',
	role: 'logo' as const,
	steamGridDbId: 900,
	value: 'https://cdn2.steamgriddb.com/icon/aaaaaaaaaaaaaaaa.png',
	source: 'steamgriddb',
	url: 'https://www.steamgriddb.com/game/900',
	width: 512,
	height: 512,
	selectionToken: 'signed-artwork-option-a',
}
const optionB = { ...optionA, assetId: '112', value: 'https://cdn2.steamgriddb.com/icon/bbbbbbbbbbbbbbbb.png', selectionToken: 'signed-artwork-option-b' }
describe('automatic information is a reviewed sparse update', () => {
	beforeEach(async () => {
		vi.clearAllMocks()
		await i18n.changeLanguage('en')
		mocks.preview.mockResolvedValue(preview)
		mocks.preference.mockResolvedValue(true)
		mocks.apply.mockImplementation(async (id, _token, fields: string[]) => {
			const reviewed = await mocks.preview.mock.results.at(-1)!.value
			const chosen = reviewed.fields.filter((candidate: { field: string }) => fields.includes(candidate.field))
			return {
				game: {
					...game,
					id,
					...Object.fromEntries(chosen.map((candidate: { field: string; value: unknown }) => [candidate.field, candidate.value])),
					...(chosen.some((candidate: { field: string }) => candidate.field === 'critic')
						? { criticProvider: chosen.find((candidate: { field: string }) => candidate.field === 'critic').criticProvider ?? 'Metacritic' }
						: {}),
				},
				appliedFields: fields,
			}
		})
	})
	it('asks about existing values before any lookup and Cancel never saves', async () => {
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		expect(screen.getByRole('radio', { name: 'Fill empty fields' })).toBeChecked()
		expect(mocks.preview).not.toHaveBeenCalled()
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
		expect(close).toHaveBeenCalledOnce()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('offers SteamGridDB and official catalogs without making up a Steam App ID', async () => {
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: undefined }} onClose={vi.fn()} />)
		const source = screen.getByRole('combobox', { name: 'Artwork source' })
		expect(screen.queryByRole('option', { name: 'Steam' })).not.toBeInTheDocument()
		expect(source).toHaveValue('steamgriddb')
		await userEvent.selectOptions(source, 'official')
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenCalledWith(51, { ...lookup, artworkProvider: 'official' }, expect.any(AbortSignal))
	})
	it('lets linked games explicitly choose Steam or SteamGridDB before replacing artwork', async () => {
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: 367520 }} onClose={vi.fn()} />)
		const source = screen.getByRole('combobox', { name: 'Artwork source' })
		expect(source).toHaveValue('steam')
		expect(screen.getByRole('option', { name: 'Steam' })).toBeInTheDocument()
		await userEvent.selectOptions(source, 'steamgriddb')
		await userEvent.click(screen.getByRole('radio', { name: 'Replace existing fields' }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenCalledWith(51, { ...lookup, overwrite: true }, expect.any(AbortSignal))
	})
	it('scopes image roles independently and omits source and roles when images are disabled', async () => {
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('checkbox', { name: 'Logo' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Cover' }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenCalledWith(51, { ...lookup, artworkRoles: ['hero'] }, expect.any(AbortSignal))
		await userEvent.click(screen.getByRole('button', { name: 'Change lookup settings' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Include artwork' }))
		expect(screen.queryByRole('group', { name: 'Artwork roles' })).not.toBeInTheDocument()
		const { artworkProvider: _provider, ...withoutProvider } = lookup
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...withoutProvider, includeArtwork: false }, expect.any(AbortSignal))
	})
	it('uses the same artwork controls in batch review and saves the chosen asset through the job', async () => {
		const close = vi.fn()
		mocks.preview.mockResolvedValue({
			...preview,
			fields: [{ field: 'logo', current: null, value: optionA.value, source: optionA.source, url: optionA.url }],
			artworkOptions: { logo: [optionA, optionB] },
		})
		mocks.applyJob.mockResolvedValue({ game: { ...game, logo: optionA.value }, appliedFields: ['logo'] })
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} jobReview={{ jobId: 'fixture-job', overwrite: false, position: 1, total: 1 }} />)
		expect(screen.getByRole('combobox', { name: 'Artwork source' })).toHaveValue('steamgriddb')
		await userEvent.click(screen.getByRole('button', { name: i18n.t('metadata.artworkMultipleSources') }))
		const sources = within(screen.getByRole('group', { name: i18n.t('metadata.artworkMultipleSources') }))
		await userEvent.click(sources.getByRole('checkbox', { name: 'LaunchBox' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Hero' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Cover' }))
		await userEvent.click(screen.getByRole('button', { name: i18n.t('metadata.artworkIncludeWordmarks') }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: 'Use this' }))
		expect(mocks.preview).toHaveBeenCalledWith(
			51,
			{
				...lookup,
				bestMatch: true,
				artworkProvider: 'all',
				artworkProviders: ['steamgriddb', 'official'],
				artworkRoles: ['logo'],
				includeArtworkWordmarks: true,
			},
			expect.any(AbortSignal)
		)
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		expect(mocks.applyJob).toHaveBeenCalledWith('fixture-job', 51, preview.token, ['logo'], expect.any(AbortSignal), { logo: optionA.assetId })
		expect(close).toHaveBeenCalledOnce()
	})
	it('invalidates an image review when the source changes, then searches only the newly selected source', async () => {
		mocks.preview
			.mockResolvedValueOnce({
				...preview,
				fields: [{ field: 'logo', current: null, value: '/sample-artwork/harbor-logo.svg', source: 'steamgriddb', url: 'https://www.steamgriddb.com/game/100' }],
			})
			.mockResolvedValueOnce({
				...preview,
				fields: [{ field: 'logo', current: null, value: '/sample-artwork/amber-logo.svg', source: 'dekudeals', url: 'https://www.dekudeals.com/items/hollow-knight' }],
			})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByRole('figure', { name: 'Suggested Logo' })
		await userEvent.click(screen.getByRole('button', { name: 'Change source' }))
		expect(screen.queryByRole('figure', { name: 'Suggested Logo' })).not.toBeInTheDocument()
		await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Artwork source' }), 'official')
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByRole('figure', { name: 'Suggested Logo' })
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'official' }, expect.any(AbortSignal))
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('preserves selected non-artwork fields when changing the image source from review', async () => {
		const developer = { field: 'developer', current: null, value: 'Team Cherry', source: 'steam', url: 'https://store.steampowered.com/app/367520/' }
		const logo = { field: 'logo', current: game.logo, value: '/sample-artwork/harbor-logo.svg', source: 'steamgriddb', url: 'https://www.steamgriddb.com/game/100' }
		mocks.preview
			.mockResolvedValueOnce({ ...preview, fields: [developer, logo] })
			.mockResolvedValueOnce({
				...preview,
				fields: [developer, { ...logo, value: '/sample-artwork/amber-logo.svg', source: 'nintendo', url: 'https://www.nintendo.com/us/store/products/verified-game-switch-2/' }],
			})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByRole('figure', { name: 'Suggested Logo' })
		await userEvent.click(screen.getByRole('button', { name: 'Change source' }))
		expect(screen.queryByRole('figure', { name: 'Suggested Logo' })).not.toBeInTheDocument()
		await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Artwork source' }), 'official')
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByRole('link', { name: 'Source: Nintendo' })
		expect(screen.getByRole('checkbox', { name: 'Developer' })).toBeChecked()
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'official' }, expect.any(AbortSignal))
	})
	it('makes Steam available after choosing a Steam identity, but still requires an explicit source change', async () => {
		const steam = { source: 'steam', steamAppId: 100, name: 'Linked edition', url: 'https://store.steampowered.com/app/100/' }
		mocks.preview
			.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [steam] })
			.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [steam] })
			.mockResolvedValueOnce(preview)
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: undefined }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Linked edition/ }))
		await screen.findByText(i18n.t('metadata.durationUnavailable'))
		await userEvent.click(screen.getByRole('button', { name: 'Change lookup settings' }))
		expect(screen.getByRole('option', { name: 'Steam' })).toBeInTheDocument()
		const source = screen.getByRole('combobox', { name: 'Artwork source' })
		expect(source).toHaveValue('steamgriddb')
		await userEvent.selectOptions(source, 'steam')
		expect(screen.queryByRole('button', { name: 'Look up information' })).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'steam', steamAppId: 100 }, expect.any(AbortSignal))
	})
	it('looks up only after approval, shows provenance and saves only checked fields', async () => {
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenCalledWith(51, lookup, expect.any(AbortSignal))
		expect(mocks.apply).not.toHaveBeenCalled()
		expect(screen.getAllByRole('link', { name: /Source: Steam/ })[0]).toHaveAttribute('rel', 'noopener noreferrer')
		await userEvent.click(screen.getByRole('checkbox', { name: 'Release date' }))
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(mocks.apply).toHaveBeenCalledWith(51, preview.token, ['developer'], expect.any(AbortSignal)))
		expect(close).toHaveBeenCalled()
	})
	it('explicitly includes validated source and critic links in native keyboard order', async () => {
		mocks.preview.mockResolvedValue({
			...preview,
			notices: [],
			fields: [
				{
					field: 'critic',
					current: null,
					value: 89,
					criticProvider: 'OpenCritic',
					criticUrl: 'https://opencritic.com/game/3985/hollow-knight',
					source: 'dekudeals',
					url: 'https://www.dekudeals.com/items/hollow-knight',
				},
			],
		})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const source = await screen.findByRole('link', { name: /Source: OpenCritic via Deku Deals/ }),
			provider = screen.getByRole('link', { name: 'View OpenCritic' })
		for (const link of [source, provider]) {
			expect(link).toHaveAttribute('tabindex', '0')
			expect(link).toHaveAttribute('rel', 'noopener noreferrer')
		}
		source.focus()
		await userEvent.tab()
		expect(provider).toHaveFocus()
		await userEvent.tab({ shift: true })
		expect(source).toHaveFocus()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('does not turn a rejected provenance URL into a keyboard stop or render an unsafe critic link', async () => {
		mocks.preview.mockResolvedValue({
			...preview,
			fields: [
				{
					field: 'critic',
					current: null,
					value: 89,
					criticProvider: 'OpenCritic',
					criticUrl: 'https://untrusted.invalid/critic',
					source: 'steam',
					url: 'https://untrusted.invalid/source',
				},
			],
		})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const source = await screen.findByText('Source: Steam')
		expect(source).not.toHaveAttribute('href')
		expect(source).not.toHaveAttribute('tabindex')
		expect(screen.queryByRole('link', { name: /Source: Steam|View OpenCritic/ })).not.toBeInTheDocument()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('overwrite is an explicit lookup setting, not permission to clear absent fields', async () => {
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('radio', { name: 'Replace existing fields' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Include artwork' }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		const { artworkProvider: _manualArtworkProvider, ...withoutArtworkProvider } = lookup
		expect(mocks.preview).toHaveBeenCalledWith(51, { ...withoutArtworkProvider, overwrite: true, includeArtwork: false }, expect.any(AbortSignal))
	})
	it('a stale save stays open with its selections and requires a new review', async () => {
		mocks.apply.mockRejectedValue(Object.assign(new Error('Fixture conflict'), { status: 409 }))
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		expect(await screen.findByRole('alert')).toHaveTextContent('game changed')
		expect(close).not.toHaveBeenCalled()
		expect(screen.getByRole('checkbox', { name: 'Developer' })).toBeChecked()
		expect(screen.getByRole('button', { name: 'Save selected fields' })).toBeDisabled()
	})
	it('refreshes an expired server review and requires a fresh selection for changed proposals', async () => {
		const steam = { source: 'steam', steamAppId: 100, name: 'Selected edition', url: 'https://store.steampowered.com/app/100/' }
		const proposedCritic = { field: 'critic', current: null, value: 91, criticProvider: 'Metacritic', source: 'steam', url: steam.url }
		const updatedCritic = { ...proposedCritic, criticProvider: 'OpenCritic', source: 'dekudeals', url: 'https://www.dekudeals.com/items/selected-edition' }
		const old = { ...preview, matches: [steam], fields: [...preview.fields, proposedCritic] }
		const renewed = {
			...old,
			token: 'fresh-fixture-review',
			fields: [...preview.fields, updatedCritic, { field: 'name', current: game.name, value: 'New fixture name', source: 'steam', url: steam.url }],
		}
		mocks.preview
			.mockResolvedValueOnce({ ...old, token: null, fields: [] })
			.mockResolvedValueOnce(old)
			.mockResolvedValueOnce(renewed)
		mocks.apply.mockRejectedValueOnce(Object.assign(new Error('Fixture expired'), { status: 409, code: 'metadataReviewExpired' }))
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Selected edition/ }))
		await userEvent.click(await screen.findByRole('checkbox', { name: 'Release date' }))
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('metadata.reviewExpired'))
		expect(screen.getByRole('checkbox', { name: 'Critic rating' })).toBeChecked()
		await userEvent.click(screen.getByRole('button', { name: 'Refresh review' }))
		expect(await screen.findByText('91 /100 · OpenCritic')).toBeInTheDocument()
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, steamAppId: 100 }, expect.any(AbortSignal))
		expect(screen.getByRole('checkbox', { name: 'Developer' })).toBeChecked()
		expect(screen.getByRole('checkbox', { name: 'Release date' })).not.toBeChecked()
		expect(screen.getByRole('checkbox', { name: 'Critic rating' })).not.toBeChecked()
		expect(screen.getByRole('checkbox', { name: i18n.t('metadata.fields.name') })).not.toBeChecked()
		expect(mocks.apply).toHaveBeenCalledOnce()
		expect(close).not.toHaveBeenCalled()
		await userEvent.click(screen.getByRole('checkbox', { name: 'Critic rating' }))
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(close).toHaveBeenCalledOnce())
		expect(mocks.apply).toHaveBeenLastCalledWith(51, renewed.token, ['developer', 'critic'], expect.any(AbortSignal))
	})
	it('shows the localized renewal action at the expiry deadline without making a write', async () => {
		await i18n.changeLanguage('es')
		vi.useFakeTimers()
		try {
			mocks.preview.mockResolvedValueOnce({ ...preview, reviewExpiresInSeconds: 600 })
			renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
			await act(async () => {
				fireEvent.click(screen.getByRole('button', { name: 'Buscar información' }))
			})
			expect(screen.getByRole('button', { name: 'Guardar campos seleccionados' })).toBeEnabled()
			act(() => {
				vi.advanceTimersByTime(600_000)
			})
			expect(screen.getByRole('alert')).toHaveTextContent('Esta revisión ha caducado.')
			expect(screen.getByRole('button', { name: 'Actualizar revisión' })).toBeEnabled()
			expect(mocks.apply).not.toHaveBeenCalled()
		} finally {
			vi.useRealTimers()
		}
	})
	it('empty or failed sources never become a success or invented duration', async () => {
		mocks.preview.mockResolvedValue({ ...preview, token: null, fields: [], notices: ['durationUnavailable', 'noChanges'] })
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByText(i18n.t('metadata.durationUnavailable'))).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Save selected fields' })).toBeDisabled()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('cancels a read-only lookup, ignores its late response and makes no save', async () => {
		let resolve!: (value: typeof preview) => void
		const pending = new Promise<typeof preview>((yes) => {
			resolve = yes
		})
		mocks.preview.mockReturnValueOnce(pending)
		const close = vi.fn()
		const view = renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const signal = mocks.preview.mock.calls[0][2] as AbortSignal
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
		expect(signal.aborted).toBe(true)
		expect(close).toHaveBeenCalledOnce()
		view.unmount()
		await act(async () => {
			resolve(preview)
			await pending
		})
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('shows a failed lookup and retries only through another explicit lookup action', async () => {
		mocks.preview.mockRejectedValueOnce(new Error('Fixture provider unavailable'))
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('metadata.lookupFailed'))
		expect(mocks.apply).not.toHaveBeenCalled()
		expect(mocks.preview).toHaveBeenCalledOnce()
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenCalledTimes(2)
	})
	it('retains reviewed selections after a failed save and does not dismiss a pending write', async () => {
		let reject!: (reason: unknown) => void
		const pending = new Promise((_, no) => {
			reject = no
		})
		mocks.apply.mockReturnValueOnce(pending)
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
		await userEvent.click(screen.getByRole('button', { name: 'Close' }))
		expect(close).not.toHaveBeenCalled()
		await act(async () => {
			reject(new Error('Fixture write unavailable'))
			await expect(pending).rejects.toThrow('Fixture write unavailable')
		})
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('metadata.saveFailed'))
		expect(screen.getByRole('checkbox', { name: 'Developer' })).toBeChecked()
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(close).toHaveBeenCalledOnce())
		expect(mocks.apply).toHaveBeenCalledTimes(2)
	})
	it('requires a chosen identity for an ambiguous result and can return to its original lookup settings', async () => {
		const match = { source: 'wikidata', name: 'Matching fixture edition', wikidataId: 'Q7889', url: 'https://www.wikidata.org/wiki/Q7889' }
		mocks.preview.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [match], notices: ['chooseIdentity'] })
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: undefined }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Matching fixture edition/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, wikidataId: 'Q7889' }, expect.any(AbortSignal))
		await userEvent.click(screen.getByRole('button', { name: i18n.t('metadata.back') }))
		expect(screen.getByRole('radio', { name: 'Fill empty fields' })).toBeChecked()
		expect(screen.getByRole('checkbox', { name: 'Include artwork' })).toBeChecked()
		expect(mocks.preview).toHaveBeenCalledTimes(2)
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('keeps a linked App ID fixed and reviews public numbers, dates and independent artwork roles', async () => {
		const matches = [
			{ source: 'steam', name: 'Existing linked edition', steamAppId: 100, url: 'https://store.steampowered.com/app/100/' },
			{ source: 'steam', name: 'Different linked edition', steamAppId: 200, url: 'https://store.steampowered.com/app/200/' },
		]
		const fields = [
			...preview.fields,
			{ field: 'critic', current: 0, value: 90, source: 'steam', url: matches[0].url },
			...(['logo', 'hero', 'cover'] as const).map((role) => ({ field: role, current: '', value: `/sample-artwork/amber-${role}.svg`, source: 'steam', url: matches[0].url })),
		]
		mocks.preview
			.mockResolvedValueOnce({ ...preview, fields: [], matches, token: null })
			.mockResolvedValueOnce({
				...preview,
				fields: fields.map((field) => ({
					...field,
					source: field.field === 'developer' ? 'wikidata' : 'steam',
					url: field.field === 'developer' ? 'https://www.wikidata.org/wiki/Q7889' : field.url,
				})),
			})
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: 100 }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByRole('button', { name: /Different linked edition/ })).toBeDisabled()
		await userEvent.click(screen.getByRole('button', { name: /Existing linked edition/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'steam', steamAppId: 100 }, expect.any(AbortSignal))
		expect(screen.getByRole('link', { name: /Source: Wikidata/ })).toHaveAttribute('href', 'https://www.wikidata.org/wiki/Q7889')
		expect(document.querySelectorAll('.gdb-editor-artwork-preview')).toHaveLength(6)
		for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox)
		expect(screen.getByRole('button', { name: 'Save selected fields' })).toBeDisabled()
		await userEvent.click(screen.getByRole('checkbox', { name: 'Developer' }))
		expect(screen.getByRole('button', { name: 'Save selected fields' })).toBeEnabled()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it.each(['logo', 'hero', 'cover'] as const)('compares the reviewed current and suggested %s artwork, not just their URLs', async (role) => {
		const label = role[0].toUpperCase() + role.slice(1),
			current = `/sample-artwork/amber-${role}.svg`,
			suggested = `/sample-artwork/harbor-${role}.svg`
		mocks.preview.mockResolvedValueOnce({ ...preview, fields: [{ field: role, current, value: suggested, source: 'steam', url: 'https://store.steampowered.com/app/100/' }] })
		renderWithProviders(<GameMetadataSheet game={{ ...game, [role]: `/sample-artwork/orbit-${role}.svg` }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const previous = await screen.findByRole('figure', { name: `Current ${label}` }),
			proposed = screen.getByRole('figure', { name: `Suggested ${label}` })
		expect(previous).toHaveClass(`gdb-editor-artwork-preview--${role}`)
		expect(proposed).toHaveClass(`gdb-editor-artwork-preview--${role}`)
		expect(within(previous).getByRole('img')).toHaveAttribute('src', expect.stringContaining(current))
		expect(within(proposed).getByRole('img')).toHaveAttribute('src', expect.stringContaining(suggested))
		expect(within(previous).getByRole('img')).toHaveAccessibleName(`Current ${label} for Hollow Knight`)
		expect(within(proposed).getByRole('img')).toHaveAccessibleName(`Suggested ${label} for Hollow Knight`)
		expect(screen.getAllByText('Image URL')).toHaveLength(2)
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('keeps an empty current image visible instead of borrowing the proposal or another artwork role', async () => {
		mocks.preview.mockResolvedValueOnce({
			...preview,
			fields: [{ field: 'cover', current: null, value: '/sample-artwork/harbor-cover.svg', source: 'steam', url: 'https://store.steampowered.com/app/100/' }],
		})
		renderWithProviders(<GameMetadataSheet game={{ ...game, cover: '/sample-artwork/orbit-cover.svg', hero: '/sample-artwork/amber-hero.svg' }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const previous = await screen.findByRole('figure', { name: 'Current Cover' })
		expect(previous).toHaveAttribute('data-state', 'empty')
		expect(within(previous).queryByRole('img')).not.toBeInTheDocument()
		expect(within(previous).getByText('No image URL')).toBeInTheDocument()
		expect(within(screen.getByRole('figure', { name: 'Suggested Cover' })).getByRole('img')).toHaveAttribute('src', expect.stringContaining('harbor-cover.svg'))
		expect(screen.getAllByText('Image URL')).toHaveLength(1)
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it.each(['current', 'suggested'] as const)('isolates a failed %s image without hiding the other preview or changing the selection', async (failed) => {
		mocks.preview.mockResolvedValueOnce({
			...preview,
			fields: [
				{ field: 'hero', current: '/sample-artwork/amber-hero.svg', value: '/sample-artwork/harbor-hero.svg', source: 'steam', url: 'https://store.steampowered.com/app/100/' },
			],
		})
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const previous = await screen.findByRole('figure', { name: 'Current Hero' }),
			proposed = screen.getByRole('figure', { name: 'Suggested Hero' })
		const broken = failed === 'current' ? previous : proposed,
			retained = failed === 'current' ? proposed : previous
		fireEvent.load(within(retained).getByRole('img'))
		fireEvent.error(within(broken).getByRole('img'))
		expect(broken).toHaveAttribute('data-state', 'failed')
		expect(within(broken).getByText('Image could not be loaded.')).toBeInTheDocument()
		expect(retained).toHaveAttribute('data-state', 'loaded')
		expect(screen.getByRole('checkbox', { name: 'Hero' })).toBeChecked()
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
		expect(close).toHaveBeenCalledOnce()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('saves only the checked artwork from the reviewed pair, never automatically during preview', async () => {
		const fields = (['logo', 'hero', 'cover'] as const).map((role) => ({
			field: role,
			current: `/sample-artwork/amber-${role}.svg`,
			value: `/sample-artwork/harbor-${role}.svg`,
			source: 'steam',
			url: 'https://store.steampowered.com/app/100/',
		}))
		mocks.preview.mockResolvedValueOnce({ ...preview, fields })
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByRole('figure', { name: 'Current Hero' })
		expect(mocks.apply).not.toHaveBeenCalled()
		await userEvent.click(screen.getByRole('checkbox', { name: 'Logo' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Cover' }))
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(mocks.apply).toHaveBeenCalledWith(51, preview.token, ['hero'], expect.any(AbortSignal)))
		expect(close).toHaveBeenCalledOnce()
	})
	it('requires Use this, keeps a chosen candidate through navigation, and persists dismiss/undo separately from Save', async () => {
		const reviewed = {
			...preview,
			notices: [],
			fields: [{ field: 'logo', current: 'https://cdn.test/saved-logo.png', value: optionA.value, source: 'steamgriddb', url: optionA.url }],
			artworkOptions: { logo: [optionA, optionB] },
		}
		mocks.preview.mockResolvedValueOnce(reviewed)
		mocks.apply.mockResolvedValueOnce({ game: { ...game, logo: optionB.value }, appliedFields: ['logo'] })
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const logo = await screen.findByRole('checkbox', { name: 'Logo' })
		expect(logo).not.toBeChecked()
		expect(logo).toBeDisabled()
		expect(within(screen.getByRole('figure', { name: 'Suggested Logo' })).getByRole('img')).toHaveAttribute('src', artworkImageUrl(optionA.value))
		expect(mocks.apply).not.toHaveBeenCalled()

		await userEvent.click(screen.getByRole('button', { name: 'Next' }))
		expect(within(screen.getByRole('figure', { name: 'Suggested Logo' })).getByRole('img')).toHaveAttribute('src', artworkImageUrl(optionB.value))
		expect(mocks.apply).not.toHaveBeenCalled()
		await userEvent.click(screen.getByRole('button', { name: 'Use this' }))
		expect(logo).toBeChecked()
		await userEvent.click(screen.getByRole('button', { name: 'Next' }))
		expect(screen.getByRole('figure', { name: 'Selected to save — Logo' })).toBeVisible()
		expect(mocks.apply).not.toHaveBeenCalled()

		await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
		await userEvent.click(screen.getByRole('button', { name: 'Don’t show again' }))
		await waitFor(() => expect(mocks.preference).toHaveBeenCalledWith(51, optionB.selectionToken, true))
		expect(logo).not.toBeChecked()
		expect(logo).toBeDisabled()
		expect(mocks.apply).not.toHaveBeenCalled()
		await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
		await waitFor(() => expect(mocks.preference).toHaveBeenLastCalledWith(51, optionB.selectionToken, false))
		expect(mocks.apply).not.toHaveBeenCalled()

		await userEvent.click(screen.getByRole('button', { name: 'Use this' }))
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(mocks.apply).toHaveBeenCalledWith(51, preview.token, ['logo'], expect.any(AbortSignal), { logo: optionB.assetId }))
		expect(close).toHaveBeenCalledOnce()
	})
	it('shows the decoded resolutions of the current and suggested Hero before approval', async () => {
		mocks.preview.mockResolvedValueOnce({
			...preview,
			fields: [
				{ field: 'hero', current: '/sample-artwork/amber-hero.svg', value: '/sample-artwork/harbor-hero.svg', source: 'steam', url: 'https://store.steampowered.com/app/100/' },
			],
		})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		const previous = within(await screen.findByRole('figure', { name: 'Current Hero' }))
		const proposed = within(screen.getByRole('figure', { name: 'Suggested Hero' }))
		const load = (image: HTMLElement, width: number, height: number) => {
			Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } })
			fireEvent.load(image)
		}
		load(previous.getByRole('img'), 460, 215)
		load(proposed.getByRole('img'), 1232, 706)
		expect(previous.getByText('460 × 215 px')).toBeVisible()
		expect(proposed.getByText('1232 × 706 px')).toBeVisible()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('localizes the current/proposed artwork names and alt text in Spanish', async () => {
		await i18n.changeLanguage('es')
		mocks.preview.mockResolvedValueOnce({
			...preview,
			fields: [
				{ field: 'logo', current: '/sample-artwork/amber-logo.svg', value: '/sample-artwork/harbor-logo.svg', source: 'steam', url: 'https://store.steampowered.com/app/100/' },
			],
		})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Buscar información' }))
		expect(within(await screen.findByRole('figure', { name: 'Logo actual' })).getByRole('img')).toHaveAccessibleName('Logo actual de Hollow Knight')
		expect(within(screen.getByRole('figure', { name: 'Logo propuesto' })).getByRole('img')).toHaveAccessibleName('Logo propuesto de Hollow Knight')
	})
	it('guards same-tick double lookup and save actions rather than issuing duplicate requests', async () => {
		let resolveLookup!: (value: typeof preview) => void
		const lookup = new Promise<typeof preview>((resolve) => {
			resolveLookup = resolve
		})
		mocks.preview.mockReturnValueOnce(lookup)
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		const button = screen.getByRole('button', { name: 'Look up information' })
		act(() => {
			fireEvent.click(button)
			fireEvent.click(button)
		})
		expect(mocks.preview).toHaveBeenCalledOnce()
		await act(async () => {
			resolveLookup(preview)
			await lookup
		})
		let resolveSave!: (value: unknown) => void
		const save = new Promise((resolve) => {
			resolveSave = resolve
		})
		mocks.apply.mockReturnValueOnce(save)
		const apply = screen.getByRole('button', { name: 'Save selected fields' })
		act(() => {
			fireEvent.click(apply)
			fireEvent.click(apply)
		})
		expect(mocks.apply).toHaveBeenCalledOnce()
		await act(async () => {
			resolveSave({ game: { ...game, developer: 'Team Cherry', released: '2017-02-24' }, appliedFields: ['developer', 'released'] })
			await save
		})
		expect(close).toHaveBeenCalledOnce()
	})
	it('shows the original fractional duration and disclosed whole-hour proposal before saving only the checked estimate', async () => {
		mocks.preview.mockResolvedValueOnce({
			...preview,
			notices: [],
			fields: [
				{ field: 'story', current: 12, value: 24, sourceHours: 23.5, source: 'dekudeals', url: 'https://www.dekudeals.com/items/hades' },
				{ field: 'completion', current: null, value: 96, sourceHours: 95.5, source: 'dekudeals', url: 'https://www.dekudeals.com/items/hades' },
			],
		})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByText('24 h')).toBeInTheDocument()
		expect(screen.getByText('12 h')).toBeInTheDocument()
		expect(screen.getByText(/source lists 23.5 h/)).toHaveTextContent('proposed 24 h is rounded')
		expect(screen.getAllByRole('link', { name: /HLTB via Deku Deals/ })[0]).toHaveAttribute('href', 'https://www.dekudeals.com/items/hades')
		expect(mocks.apply).not.toHaveBeenCalled()
		await userEvent.click(screen.getByRole('checkbox', { name: 'Completionist' }))
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(mocks.apply).toHaveBeenCalledWith(51, preview.token, ['story'], expect.any(AbortSignal)))
	})
	it('lets the user disable external duration lookup before searching', async () => {
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('checkbox', { name: 'Include story and completionist estimates' }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenCalledWith(51, { ...lookup, includeDurations: false }, expect.any(AbortSignal))
	})
	it('requires an explicit edition choice for non-exact duration matches', async () => {
		const match = {
			source: 'dekudeals',
			dekuDealsSlug: 'fixture-definitive-edition',
			name: 'Fixture: Definitive Edition',
			url: 'https://www.dekudeals.com/items/fixture-definitive-edition',
		}
		mocks.preview
			.mockResolvedValueOnce({ ...preview, fields: [], matches: [match], notices: ['chooseDurationIdentity'], token: null })
			.mockResolvedValueOnce({ ...preview, notices: [] })
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByText(i18n.t('metadata.chooseDurationIdentity'))).toBeInTheDocument()
		expect(mocks.preview).toHaveBeenCalledOnce()
		await userEvent.click(screen.getByRole('button', { name: /Fixture: Definitive Edition/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, dekuDealsSlug: match.dekuDealsSlug }, expect.any(AbortSignal))
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('retains the chosen Steam edition when the next review chooses a duration identity', async () => {
		const steam = { source: 'steam', steamAppId: 100, name: 'Chosen Steam edition', url: 'https://store.steampowered.com/app/100/' }
		const duration = { source: 'dekudeals', dekuDealsSlug: 'chosen-edition', name: 'Chosen duration edition', url: 'https://www.dekudeals.com/items/chosen-edition' }
		mocks.preview
			.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [steam] })
			.mockResolvedValueOnce({ ...preview, matches: [duration], notices: ['chooseDurationIdentity'] })
			.mockResolvedValueOnce(preview)
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Chosen Steam edition/ }))
		await userEvent.click(await screen.findByRole('button', { name: /Chosen duration edition/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, steamAppId: 100, dekuDealsSlug: 'chosen-edition' }, expect.any(AbortSignal))
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('clears prior secondary identities when the user explicitly chooses a different Steam edition', async () => {
		const first = { source: 'steam', steamAppId: 100, name: 'First edition', url: 'https://store.steampowered.com/app/100/' },
			next = { ...first, steamAppId: 200, name: 'Different edition', url: 'https://store.steampowered.com/app/200/' }
		const duration = { source: 'dekudeals', dekuDealsSlug: 'first-edition', name: 'First duration edition', url: 'https://www.dekudeals.com/items/first-edition' }
		mocks.preview
			.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [first] })
			.mockResolvedValueOnce({ ...preview, matches: [duration], notices: ['chooseDurationIdentity'] })
			.mockResolvedValueOnce({ ...preview, matches: [next] })
			.mockResolvedValueOnce(preview)
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /First edition/ }))
		await userEvent.click(await screen.findByRole('button', { name: /First duration edition/ }))
		await userEvent.click(await screen.findByText('Choose the correct game or edition'))
		await userEvent.click(screen.getByRole('button', { name: /Different edition/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, steamAppId: 200 }, expect.any(AbortSignal))
	})
	it('shows the actual current/proposed critic providers and the public edition scope before applying', async () => {
		mocks.preview.mockResolvedValue({
			...preview,
			reviewVersion: 2,
			notices: [],
			fields: [
				{
					field: 'critic',
					current: 87,
					currentCriticProvider: 'Metacritic',
					value: 89,
					criticProvider: 'OpenCritic',
					criticScope: 'listed-platform',
					criticUrl: 'https://opencritic.com/game/3985/hollow-knight',
					source: 'dekudeals',
					url: 'https://www.dekudeals.com/items/hollow-knight',
				},
			],
		})
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={{ ...game, critic: 87, criticProvider: 'Metacritic' }} onClose={close} />)
		await userEvent.click(screen.getByRole('radio', { name: 'Replace existing fields' }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByText('87 /100 · Metacritic')).toBeInTheDocument()
		expect(screen.getByText('89 /100 · OpenCritic')).toBeInTheDocument()
		expect(screen.getByText(/platform may differ/)).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'View OpenCritic' })).toHaveAttribute('href', 'https://opencritic.com/game/3985/hollow-knight')
		expect(screen.getByRole('link', { name: /Source: OpenCritic via Deku Deals/ })).toHaveAttribute('rel', 'noopener noreferrer')
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		await waitFor(() => expect(close).toHaveBeenCalledOnce())
		expect(mocks.apply.mock.calls[0][2]).toEqual(['critic'])
	})
	it('honors critic opt-out and identifies an unchanged proposal without a fake edit label', async () => {
		mocks.preview.mockResolvedValue({
			...preview,
			overwrite: true,
			reviewVersion: 2,
			notices: [],
			fields: [{ field: 'developer', current: 'Team Cherry', value: 'Team Cherry', unchanged: true, source: 'steam', url: 'https://store.steampowered.com/app/367520/' }],
		})
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('radio', { name: 'Replace existing fields' }))
		await userEvent.click(screen.getByRole('checkbox', { name: 'Include critic rating' }))
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByText(/does not create a false edit/)).toBeInTheDocument()
		expect(mocks.preview).toHaveBeenCalledExactlyOnceWith(51, { ...lookup, overwrite: true, includeCritic: false }, expect.any(AbortSignal))
	})
	it('does not close the review on a malformed 2xx or a score saved under the wrong provider', async () => {
		mocks.preview.mockResolvedValue({
			...preview,
			fields: [{ field: 'critic', current: null, value: 91, criticProvider: 'OpenCritic', source: 'dekudeals', url: 'https://www.dekudeals.com/items/hades' }],
		})
		mocks.apply.mockResolvedValue({ game: { ...game, critic: 91, criticProvider: 'Metacritic' }, appliedFields: ['critic'] })
		const close = vi.fn()
		renderWithProviders(<GameMetadataSheet game={game} onClose={close} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await screen.findByRole('checkbox', { name: 'Critic rating' })
		await userEvent.click(screen.getByRole('button', { name: 'Save selected fields' }))
		expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('metadata.saveFailed'))
		expect(close).not.toHaveBeenCalled()
		expect(mocks.apply).toHaveBeenCalledOnce()
	})
	it('distinguishes identical game names by year and platform before choosing the 2026 remake', async () => {
		const name = 'The Legend of Zelda: Ocarina of Time'
		const original = { source: 'wikidata', name, wikidataId: 'Q213911', releaseYear: 1998, platforms: ['Nintendo 64'], url: 'https://www.wikidata.org/wiki/Q213911' }
		const remake = { ...original, wikidataId: 'Q140140365', releaseYear: 2026, platforms: ['Nintendo Switch 2'], url: 'https://www.wikidata.org/wiki/Q140140365' }
		mocks.preview.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [original, remake], notices: ['chooseIdentity'] }).mockResolvedValueOnce(preview)
		renderWithProviders(<GameMetadataSheet game={{ ...game, name, steamAppId: undefined }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByRole('button', { name: /1998 · Nintendo 64/ })).toBeVisible()
		await userEvent.click(screen.getByRole('button', { name: /2026 · Nintendo Switch 2/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, wikidataId: 'Q140140365' }, expect.any(AbortSignal))
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('retains a chosen root for artwork but clears stale artwork and Deku choices when the root edition changes', async () => {
		const root = { source: 'wikidata', name: 'Edition one', wikidataId: 'Q100', url: 'https://www.wikidata.org/wiki/Q100' }
		const art = {
			source: 'launchbox',
			name: 'Edition one',
			launchBoxId: 10,
			platforms: ['PlayStation 5'],
			releaseYear: 2026,
			url: 'https://gamesdb.launchbox-app.com/games/details/10-edition-one',
		}
		const next = { ...root, name: 'Edition two', wikidataId: 'Q200', url: 'https://www.wikidata.org/wiki/Q200' }
		mocks.preview
			.mockResolvedValueOnce({ ...preview, fields: [], matches: [root] })
			.mockResolvedValueOnce({ ...preview, fields: [], matches: [art], notices: ['chooseArtworkIdentity'] })
			.mockResolvedValueOnce({ ...preview, fields: [], matches: [next] })
			.mockResolvedValueOnce(preview)
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: undefined }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Edition one/ }))
		await userEvent.click(await screen.findByRole('button', { name: /LaunchBox · 2026 · PlayStation 5/ }))
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'launchbox', wikidataId: 'Q100', launchBoxId: 10 }, expect.any(AbortSignal))
		await userEvent.click(await screen.findByRole('button', { name: /Edition two/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'launchbox', wikidataId: 'Q200' }, expect.any(AbortSignal))
	})
	it('requires an explicit SteamGridDB choice for ambiguous artwork and sends its identity to the API', async () => {
		const root = { source: 'wikidata', name: 'Edition one', wikidataId: 'Q100', url: 'https://www.wikidata.org/wiki/Q100' }
		const first = { source: 'steamgriddb', name: 'Edition one', steamGridDbId: 101, releaseYear: 2026, url: 'https://www.steamgriddb.com/game/101' }
		const chosen = { ...first, steamGridDbId: 102, url: 'https://www.steamgriddb.com/game/102' }
		mocks.preview
			.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [root] })
			.mockResolvedValueOnce({ ...preview, token: null, fields: [], matches: [first, chosen], notices: ['chooseArtworkIdentity'] })
			.mockResolvedValueOnce({ ...preview, fields: [{ field: 'logo', current: null, value: '/sample-artwork/harbor-logo.svg', source: 'steamgriddb', url: chosen.url }] })
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: undefined }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Edition one/ }))
		expect(await screen.findByRole('button', { name: /SteamGridDB #101 · 2026/ })).toBeVisible()
		expect(screen.getByText(i18n.t('metadata.chooseArtworkIdentity'))).toBeVisible()
		expect(mocks.preview).toHaveBeenCalledTimes(2)
		await userEvent.click(screen.getByRole('button', { name: /SteamGridDB #102 · 2026/ }))
		await screen.findByRole('figure', { name: 'Suggested Logo' })
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, wikidataId: 'Q100', steamGridDbId: 102 }, expect.any(AbortSignal))
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it.each([
		['launchbox', 'LaunchBox', 'https://gamesdb.launchbox-app.com/games/details/10-verified-game'],
		['steamgriddb', 'SteamGridDB', 'https://www.steamgriddb.com/game/10'],
		['nintendo', 'Nintendo', 'https://www.nintendo.com/us/store/products/verified-game-switch-2/'],
		['dekudeals', 'Deku Deals', 'https://www.dekudeals.com/items/verified-game'],
	])('labels %s images with their real provenance, not Wikidata or HLTB', async (source, label, url) => {
		mocks.preview.mockResolvedValueOnce({ ...preview, fields: [{ field: 'hero', current: null, value: '/sample-artwork/amber-hero.svg', source, url }], notices: [] })
		renderWithProviders(<GameMetadataSheet game={game} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		expect(await screen.findByRole('link', { name: `Source: ${label}` })).toHaveAttribute('href', url)
		expect(screen.getByRole('figure', { name: 'Suggested Hero' })).toBeVisible()
		expect(mocks.apply).not.toHaveBeenCalled()
	})
	it('keeps both IDs when the chosen Wikidata identity is verified against the linked Steam app', async () => {
		const wiki = { source: 'wikidata', name: 'Verified linked edition', steamAppId: 100, wikidataId: 'Q12345', url: 'https://www.wikidata.org/wiki/Q12345' }
		mocks.preview.mockResolvedValueOnce({ ...preview, fields: [], matches: [wiki] }).mockResolvedValueOnce(preview)
		renderWithProviders(<GameMetadataSheet game={{ ...game, steamAppId: 100 }} onClose={vi.fn()} />)
		await userEvent.click(screen.getByRole('button', { name: 'Look up information' }))
		await userEvent.click(await screen.findByRole('button', { name: /Verified linked edition/ }))
		await screen.findByText('Team Cherry')
		expect(mocks.preview).toHaveBeenLastCalledWith(51, { ...lookup, artworkProvider: 'steam', steamAppId: 100, wikidataId: 'Q12345' }, expect.any(AbortSignal))
	})
})
