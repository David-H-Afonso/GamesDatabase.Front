import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { getActiveGameStatuses } from '@/services/GameStatusService/GameStatusService'
import type { GameStatus } from '@/models/api/GameStatus'
import {
	steamService,
	type SteamWishlistAnalysisJob,
	type SteamWishlistAnalysisItem,
	type SteamWishlistBrowserObservation,
	type SteamWishlistImportResult,
	type SteamWishlistItem,
	type SteamWishlistPrice,
} from '@/services/SteamService/SteamService'
import { providerState, recommendationPriority, sortWishlist, wishlistAdvice, type WishlistSort } from './wishlistSorting'

type ImportItem = { appId: number; name: string; position: number }
type WishlistFile = { items: ImportItem[]; steamId?: string; complete?: boolean; analysisCountry?: string }
const ACTIVE = ['queued', 'running', 'waiting', 'waitingBrowser', 'cancelling']
const PAGE_SIZES = [25, 50, 100, 200]
const FILTERS = ['steam', 'akp', 'archivedcatalog', 'action'] as const
const providerLabelKey = (state: string) => (state.startsWith('catalog') || ['differentRelease', 'manualFound', 'manualMissing'].includes(state) ? state : `states.${state}`)
const adviceLabelKey = (action: string) => (['reviewGift', 'superDeal'].includes(action) ? action : `advice.${action}`)
const MARKETS = [
	{ code: 'ES', label: 'spain' },
	{ code: 'US', label: 'unitedStates' },
	{ code: 'GB', label: 'unitedKingdom' },
	{ code: 'DE', label: 'germany' },
	{ code: 'FR', label: 'france' },
	{ code: 'JP', label: 'japan' },
] as const
const CSV_COLUMNS = [
	'appId',
	'name',
	'position',
	'country',
	'steamStatus',
	'steamPriceMinor',
	'steamCurrency',
	'steamDiscountPercent',
	'steamCheckedAt',
	'akpStatus',
	'akpReason',
	'akpPriceMinor',
	'akpCurrency',
	'akpMerchant',
	'akpEdition',
	'akpRegion',
	'akpUrl',
	'akpCheckedAt',
	'archivedcatalogStatus',
	'archivedcatalogReason',
	'archivedcatalogVariant',
	'archivedcatalogUrl',
	'archivedcatalogCheckedAt',
	'action',
	'score',
].join(',')

function formatPrice(minor: number, currency: string): string {
	const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency })
	const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2
	return formatter.format(minor / 10 ** fractionDigits)
}

function parseWishlistFile(text: string): WishlistFile {
	const root: unknown = JSON.parse(text)
	const analysisCountry =
		root && typeof root === 'object' && 'exportedAt' in root && 'country' in root && typeof root.country === 'string' && /^[A-Z]{2}$/.test(root.country) ? root.country : undefined
	const source = Array.isArray(root) ? root : root && typeof root === 'object' && 'items' in root ? (root as { items: unknown }).items : null
	if (!Array.isArray(source) || source.length > 2000) throw new Error('invalid')
	const items = source.map((value, index) => {
		if (!value || typeof value !== 'object') throw new Error('invalid')
		const item = value as Record<string, unknown>
		const appId = Number(item.appId ?? item.AppID)
		const name = typeof item.title === 'string' ? item.title : typeof item.name === 'string' ? item.name : ''
		if (!Number.isSafeInteger(appId) || appId <= 0 || !name.trim() || name.length > 300) throw new Error('invalid')
		const position = typeof item.position === 'number' && Number.isSafeInteger(item.position) && item.position >= 0 && item.position <= 2147483647 ? item.position : index
		return {
			appId,
			name: name.trim(),
			position,
			...(analysisCountry
				? {
						steam: item.steam,
						akp: item.akp,
						archivedcatalog: item.archivedcatalog,
						isDlc: item.isDlc,
						onlineHeavy: item.onlineHeavy,
					}
				: {}),
		}
	})
	if (new Set(items.map((item) => item.appId)).size !== items.length) throw new Error('invalid')
	if (root && typeof root === 'object' && 'steamId' in root) {
		if (typeof root.steamId !== 'string' || !/^\d{17}$/.test(root.steamId) || !('complete' in root)) throw new Error('invalid')
		return { items, steamId: root.steamId, complete: root.complete === true }
	}
	if (root && typeof root === 'object' && 'exportedAt' in root) return { items, complete: false, analysisCountry }
	return { items }
}

export function SteamWishlistPanel() {
	const { t } = useTranslation()
	const [items, setItems] = useState<SteamWishlistItem[]>([])
	const [pending, setPending] = useState<WishlistFile | null>(null)
	const [loading, setLoading] = useState(true)
	const [saving, setSaving] = useState(false)
	const [steamImporting, setSteamImporting] = useState(false)
	const [error, setError] = useState('')
	const [result, setResult] = useState<SteamWishlistImportResult | null>(null)
	const [prices, setPrices] = useState<Record<number, SteamWishlistPrice>>({})
	const [job, setJob] = useState<SteamWishlistAnalysisJob | null>(null)
	const [observations, setObservations] = useState<{ country: string; items: SteamWishlistAnalysisItem[] }>()
	const [startingAnalysis, setStartingAnalysis] = useState(false)
	const [country, setCountry] = useState('ES')
	const [sort, setSort] = useState<WishlistSort>('original')
	const [descending, setDescending] = useState(false)
	const [filters, setFilters] = useState<Partial<Record<(typeof FILTERS)[number], string>>>({})
	const [selected, setSelected] = useState<Set<number>>(new Set())
	const [browserSources, setBrowserSources] = useState(true)
	const [pairing, setPairing] = useState<string>()
	const [copyStatus, setCopyStatus] = useState('')
	const [page, setPage] = useState(0)
	const [pageSize, setPageSize] = useState(50)
	const [search, setSearch] = useState('')
	const [addItem, setAddItem] = useState<SteamWishlistItem>()
	const [statuses, setStatuses] = useState<GameStatus[]>([])
	const [statusId, setStatusId] = useState(0)
	const [adding, setAdding] = useState(false)
	const analysis = Object.fromEntries((observations?.country === country ? observations.items : []).map((item) => [item.appId, item]))
	if (job?.country === country)
		for (const item of job.items) {
			const previous = analysis[item.appId]
			const currentSources = Object.fromEntries(
				Object.entries(item.sources ?? {}).filter(([, source]) => source.status !== 'cancelled' && (source.status !== 'pending' || ACTIVE.includes(job.state)))
			)
			for (const [provider, source] of Object.entries(previous?.sources ?? {})) {
				if (source.correctionSource === 'manual') currentSources[provider] = source
			}
			const freshAkp = currentSources.akp
			const savedAkp = previous?.sources?.akp
			const priorAkp = savedAkp?.status === 'ok' ? savedAkp : savedAkp?.previous
			if (
				(freshAkp?.status === 'unavailable' || freshAkp?.status === 'blocked') &&
				!freshAkp.previous &&
				priorAkp?.status === 'ok' &&
				priorAkp.checkedAt &&
				freshAkp.checkedAt &&
				Date.parse(priorAkp.checkedAt) <= Date.parse(freshAkp.checkedAt)
			) {
				currentSources.akp = { ...freshAkp, previous: priorAkp }
			}
			const freshArchivedCatalog = currentSources.archivedcatalog
			const savedArchivedCatalog = previous?.sources?.archivedcatalog
			if (
				freshArchivedCatalog?.status === 'ok' &&
				savedArchivedCatalog?.status === 'ok' &&
				!freshArchivedCatalog.archiveDetails &&
				savedArchivedCatalog.archiveDetails &&
				freshArchivedCatalog.sourceUrl === savedArchivedCatalog.sourceUrl &&
				((['standard', 'without'].includes(freshArchivedCatalog.variant ?? '') && ['standard', 'without'].includes(savedArchivedCatalog.variant ?? '')) ||
					freshArchivedCatalog.variant === savedArchivedCatalog.variant)
			) {
				currentSources.archivedcatalog = { ...freshArchivedCatalog, catalogSource: savedArchivedCatalog.catalogSource, archiveDetails: savedArchivedCatalog.archiveDetails }
			}
			analysis[item.appId] = {
				...item,
				isDlc: item.isDlc ?? previous?.isDlc,
				onlineHeavy: item.onlineHeavy ?? previous?.onlineHeavy,
				sources: { ...previous?.sources, ...currentSources },
			}
		}
	const sortedItems = sortWishlist(items, prices, sort, analysis, descending)
	const adviceFor = (id: number) => wishlistAdvice(prices[id], analysis[id]?.sources, analysis[id])
	const filterValue = (column: (typeof FILTERS)[number], id: number) => {
		if (column === 'steam') return prices[id]?.status ?? 'unchecked'
		if (column === 'action') return adviceFor(id).action
		return providerState(analysis[id]?.sources?.[column])
	}
	const query = search.trim().toLocaleLowerCase()
	const activeFilterCount = FILTERS.filter((column) => filters[column]).length
	const filteredItems = sortedItems.filter(
		(item) =>
			(!query || item.name.toLocaleLowerCase().includes(query) || String(item.appId) === query) &&
			FILTERS.every((column) => !filters[column] || filters[column] === filterValue(column, item.appId))
	)
	const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize))
	const visiblePage = Math.min(page, pageCount - 1)
	const firstRow = visiblePage * pageSize
	const visibleItems = filteredItems.slice(firstRow, firstRow + pageSize)
	const selectedIds = items.filter((item) => selected.has(item.appId)).map((item) => item.appId)
	const allVisibleSelected = visibleItems.length > 0 && visibleItems.every((item) => selected.has(item.appId))
	const someVisibleSelected = !allVisibleSelected && visibleItems.some((item) => selected.has(item.appId))
	const setPageCheckbox = (input: HTMLInputElement | null) => {
		if (input) input.indeterminate = someVisibleSelected
	}
	const resetFilters = () => {
		setFilters({})
		setSearch('')
		setPage(0)
	}
	const selectItems = (ids: number[], checked: boolean) =>
		setSelected((current) => {
			const next = new Set(current)
			for (const id of ids) {
				if (checked) next.add(id)
				else next.delete(id)
			}
			return next
		})
	const changeSort = (column: WishlistSort) => {
		setDescending(sort === column && !descending)
		setSort(column)
		setPage(0)
	}
	const active = !!job && ACTIVE.includes(job.state)
	const combined = !!job?.items.some((item) => item.sources)

	const prepareAdd = async (item: SteamWishlistItem) => {
		setError('')
		try {
			const available = await getActiveGameStatuses()
			setStatuses(available)
			setStatusId(available.find((status) => /^(pending|pendiente)$/i.test(status.name.trim()))?.id ?? 0)
			setAddItem(item)
		} catch {
			setError(t('admin.steam.wishlist.addError'))
		}
	}

	const saveToGdb = async () => {
		if (!addItem || !statusId || adding) return
		setAdding(true)
		setError('')
		try {
			const game = await steamService.addStoreGame(addItem.appId, { wishlistStatusId: statusId })
			if (!game.gdbGameId) throw new Error('Unconfirmed game')
			setItems((current) => current.map((item) => (item.appId === addItem.appId ? { ...item, gdbGameId: game.gdbGameId } : item)))
			setAddItem(undefined)
		} catch {
			setError(t('admin.steam.wishlist.addError'))
		} finally {
			setAdding(false)
		}
	}

	const refresh = async () => {
		setLoading(true)
		setError('')
		try {
			const [wishlist, latestPrices, currentJob, history] = await Promise.all([
				steamService.getWishlist(),
				steamService.getWishlistPrices(country),
				steamService.getCurrentWishlistAnalysisJob(),
				steamService.getWishlistObservations(country),
			])
			setItems(wishlist)
			setPrices(Object.fromEntries(latestPrices.map((price) => [price.appId, price])))
			setJob(currentJob)
			setObservations({ country, items: history })
		} catch {
			setError(t('admin.steam.wishlist.loadError'))
		} finally {
			setLoading(false)
		}
	}

	const startAnalysis = async (appId?: number | number[]) => {
		if (startingAnalysis || active || !items.length) return
		setStartingAnalysis(true)
		setError('')
		try {
			setJob(await steamService.startWishlistAnalysis(country, browserSources, appId))
			if (browserSources) window.postMessage('dealforge:analysis-started', window.location.origin)
		} catch {
			setError(t('admin.steam.wishlist.analysisStartError'))
		} finally {
			setStartingAnalysis(false)
		}
	}

	const cancelAnalysis = async () => {
		if (!job || job.cancelRequested) return
		try {
			setJob(await steamService.cancelWishlistAnalysis(job.id))
		} catch {
			setError(t('admin.steam.wishlist.analysisCancelError'))
		}
	}

	useEffect(() => {
		void refresh()
	}, [country])

	useEffect(() => {
		let busy = false
		const origin = window.location.origin
		const handle = async (event: MessageEvent) => {
			const { type, challenge } = event.data ?? {}
			if (
				event.source !== window ||
				event.origin !== origin ||
				type !== 'dealforge:session-challenge' ||
				typeof challenge !== 'string' ||
				!/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
				busy
			)
				return
			busy = true
			try {
				const session = await steamService.startDealForgeSession(challenge)
				window.postMessage({ type: 'dealforge:session-response', challenge, ...session }, origin)
			} catch {
				window.postMessage({ type: 'dealforge:session-response', challenge }, origin)
			} finally {
				busy = false
			}
		}
		window.addEventListener('message', handle)
		window.postMessage('dealforge:gdb-ready', origin)
		return () => window.removeEventListener('message', handle)
	}, [])

	useEffect(() => {
		if (!job || !ACTIVE.includes(job.state)) return
		let cancelled = false
		let timeout: number | undefined
		const poll = async () => {
			try {
				const [updatedJob, latestPrices] = await Promise.all([steamService.getCurrentWishlistAnalysisJob(), steamService.getWishlistPrices(country)])
				if (cancelled) return
				if (updatedJob && ACTIVE.includes(updatedJob.state)) {
					timeout = window.setTimeout(() => void poll(), 1500)
				} else {
					const history = await steamService.getWishlistObservations(country)
					if (cancelled) return
					setObservations({ country, items: history })
				}
				setJob(updatedJob)
				setPrices(Object.fromEntries(latestPrices.map((price) => [price.appId, price])))
			} catch {
				if (!cancelled) timeout = window.setTimeout(() => void poll(), 3000)
			}
		}
		timeout = window.setTimeout(() => void poll(), 1000)
		return () => {
			cancelled = true
			if (timeout !== undefined) window.clearTimeout(timeout)
		}
	}, [country, job?.id, job?.state])

	const chooseFile = async (file?: File) => {
		setPending(null)
		setResult(null)
		setError('')
		if (!file) return
		try {
			if (file.size > 1_000_000) throw new Error('invalid')
			setPending(parseWishlistFile(await file.text()))
		} catch {
			setError(t('admin.steam.wishlist.invalidFile'))
		}
	}

	const exportWishlist = (format: 'json' | 'csv') => {
		const rows = sortedItems.map((item) => ({
			appId: item.appId,
			name: item.name,
			position: item.position,
			steam: prices[item.appId],
			akp: analysis[item.appId]?.sources?.akp,
			archivedcatalog: analysis[item.appId]?.sources?.archivedcatalog,
			isDlc: analysis[item.appId]?.isDlc,
			onlineHeavy: analysis[item.appId]?.onlineHeavy,
			...adviceFor(item.appId),
		}))
		const csvCell = (value: unknown) => {
			const text = value == null ? '' : String(value)
			return `"${(/^\s*[=+\-@]|\r|\n/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
		}
		const csvRows = () =>
			rows.map(({ appId, name, position, steam, akp, archivedcatalog, action, score }) =>
				[
					appId,
					name,
					position,
					country,
					steam?.status,
					steam?.finalMinor,
					steam?.currency,
					steam?.discountPercent,
					steam?.checkedAt,
					akp?.status,
					akp?.reason,
					akp?.finalMinor,
					akp?.currency,
					akp?.merchant,
					akp?.edition,
					akp?.region,
					akp?.sourceUrl,
					akp?.checkedAt,
					archivedcatalog?.status,
					archivedcatalog?.reason,
					archivedcatalog?.variant,
					archivedcatalog?.sourceUrl,
					archivedcatalog?.checkedAt,
					action,
					score,
				]
					.map(csvCell)
					.join(',')
			)
		const payload =
			format === 'json'
				? JSON.stringify(
						{
							version: 1,
							exportedAt: new Date().toISOString(),
							country,
							items: rows,
						},
						null,
						2
					)
				: `\uFEFF${[CSV_COLUMNS, ...csvRows()].join('\r\n')}`
		const url = URL.createObjectURL(new Blob([payload], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' }))
		const link = document.createElement('a')
		link.href = url
		link.download = `steam-wishlist.${format}`
		link.click()
		window.setTimeout(() => URL.revokeObjectURL(url), 1000)
	}

	const pairBrowser = async () => {
		setError('')
		try {
			setCopyStatus('')
			setPairing(await steamService.pairWishlistBrowser())
		} catch {
			setError(t('admin.steam.wishlist.pairError'))
		}
	}

	const copyPairing = async (code: string) => {
		try {
			await navigator.clipboard.writeText(code)
			setCopyStatus(t('admin.steam.wishlist.pairCopied'))
		} catch {
			setCopyStatus(t('admin.steam.wishlist.pairHelp'))
		}
	}

	const renderSource = (item: SteamWishlistItem, provider: 'akp' | 'archivedcatalog', observation?: SteamWishlistBrowserObservation): ReactNode => {
		const source: SteamWishlistBrowserObservation = observation ?? { status: 'unknown' }
		const manual = source.correctionSource === 'manual'
		const query = encodeURIComponent(item.name)
		const searchUrl = provider === 'akp' ? `https://www.allkeyshop.com/blog/products/?search_name=${query}` : `https://archived-source.invalid/?s=${query}`
		const state = providerState(observation)
		const amount = source.status === 'ok' && source.finalMinor != null && source.currency ? formatPrice(source.finalMinor, source.currency) : null
		const label = manual
			? t(`admin.steam.wishlist.${source.reason === 'manualFound' ? 'manualFound' : 'manualMissing'}`)
			: t(`admin.steam.wishlist.${providerLabelKey(state)}`, { defaultValue: t('admin.steam.wishlist.states.unknown') })
		const merchant = source.status === 'ok' ? source.merchant : undefined
		const metadata = [merchant, source.region].filter(Boolean).join(' · ')
		const archive = source.status === 'ok' && source.catalogSource === 'archivedcatalogDaily' ? source.archiveDetails : undefined
		const archiveInfo = [source.variant && source.edition, archive?.size, archive?.languages].filter(Boolean).join(' · ')
		const archivelinks =
			source.variant === 'without' || source.variant === 'standard'
				? (archive?.archivelinks ?? (archive?.archivelink ? [archive.archivelink] : [])).filter((link) => /^archivelink:\?xt=urn:archiveid:(?:[a-fA-F0-9]{40}|[A-Za-z2-7]{32})(?:&[!-~]*)?$/.test(link))
				: []
		const details = [
			metadata,
			source.edition,
			source.catalogSource && t('admin.steam.wishlist.catalogSource'),
			source.correctionSource && t('admin.steam.wishlist.officialPriceExcluded'),
			source.reason && t(`admin.steam.wishlist.providerReasons.${source.reason}`, { defaultValue: label }),
			source.checkedAt && new Date(source.checkedAt).toLocaleString(),
		]
			.filter(Boolean)
			.join(' · ')
		const value =
			amount != null ? (
				<strong>{amount}</strong>
			) : (
				<span className='steam-wishlist-pill' data-status={source.variant === 'with' ? 'variant' : source.status}>
					{label}
				</span>
			)
		return (
			<div className='steam-wishlist-source' title={details || undefined}>
				{archive?.coverUrl?.startsWith('https://') && (
					<img
						className='steam-wishlist-archive-cover'
						src={archive.coverUrl}
						loading='lazy'
						referrerPolicy='no-referrer'
						alt=''
						onError={(event) => {
							event.currentTarget.hidden = true
						}}
					/>
				)}
				<div className='steam-wishlist-source-heading'>
					<a href={source.sourceUrl && (source.status === 'ok' || manual) ? source.sourceUrl : searchUrl} target='_blank' rel='noreferrer'>
						{value}
					</a>
					{archivelinks.map((archivelink, index) => {
						const name = `${t('admin.steam.wishlist.downloadArchive')}${archivelinks.length > 1 ? ` ${index + 1}` : ''}`
						return (
							<a className='steam-wishlist-archivelink' key={archivelink} href={archivelink} aria-label={name} title={name}>
								<svg viewBox='0 0 24 24' width='16' height='16' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
									<path d='M4 5h4v8a4 4 0 0 0 8 0V5h4v8a8 8 0 0 1-16 0zM4 9h4m8 0h4' />
								</svg>
								{archivelinks.length > 1 && <span aria-hidden='true'>{index + 1}</span>}
							</a>
						)
					})}
				</div>
				{archiveInfo && source.status === 'ok' && <small className='steam-wishlist-source-meta'>{archiveInfo}</small>}
				{!!archive?.tags?.length && (
					<span className='steam-wishlist-archive-tags'>
						{archive.tags.slice(0, 4).map((tag) => (
							<small key={tag}>{tag}</small>
						))}
					</span>
				)}
				{metadata && <small className='steam-wishlist-source-meta'>{metadata}</small>}
				{source.unverifiedGift && (
					<small className='steam-wishlist-source-meta'>
						{t('admin.steam.wishlist.unverifiedGift', {
							price: formatPrice(source.unverifiedGift.finalMinor, source.unverifiedGift.currency),
							merchant: source.unverifiedGift.merchant,
						})}
					</small>
				)}
				{source.previous && (
					<a className='steam-wishlist-previous' href={source.previous.sourceUrl} target='_blank' rel='noreferrer'>
						{t('admin.steam.wishlist.previousObservation')}
						{source.previous.checkedAt && ` · ${new Date(source.previous.checkedAt).toLocaleDateString()}`}
					</a>
				)}
				{source.status !== 'skipped' && (
					<details className='steam-wishlist-override'>
						<summary>{t('admin.steam.wishlist.manualReview')}</summary>
						<form
							onSubmit={async (event) => {
								event.preventDefault()
								const data = new FormData(event.currentTarget)
								const decision = String(data.get('decision'))
								const url = String(data.get('sourceUrl') ?? '').trim()
								setError('')
								try {
									await steamService.overrideWishlistSource(item.appId, country, provider, decision, url || undefined)
									await refresh()
								} catch {
									setError(t('admin.steam.wishlist.manualError'))
								}
							}}>
							<a href={searchUrl} target='_blank' rel='noreferrer'>
								{t('admin.steam.wishlist.searchSource')}
							</a>
							<label className='steam-wishlist-field'>
								{t('admin.steam.wishlist.manualReview')}
								<select name='decision' defaultValue={manual ? (source.reason === 'manualFound' ? 'found' : 'missing') : 'auto'}>
									<option value='auto'>{t('admin.steam.wishlist.manualAuto')}</option>
									<option value='found'>{t('admin.steam.wishlist.manualFound')}</option>
									<option value='missing'>{t('admin.steam.wishlist.manualMissing')}</option>
								</select>
							</label>
							<label className='steam-wishlist-field'>
								{t('admin.steam.wishlist.manualUrl')}
								<input type='url' name='sourceUrl' defaultValue={manual ? source.sourceUrl : ''} maxLength={500} />
							</label>
							<button className='btn btn-secondary btn-sm' type='submit'>
								{t('admin.steam.wishlist.manualSave')}
							</button>
						</form>
					</details>
				)}
			</div>
		)
	}

	const importItems = async (complete: boolean) => {
		if (!pending || saving || (complete && pending.complete === false)) return
		if (complete && !window.confirm(t('admin.steam.wishlist.replaceConfirm', { count: pending.items.length }))) return
		setSaving(true)
		setError('')
		try {
			setResult(await steamService.importWishlist(pending.items, complete, pending.steamId, pending.analysisCountry))
			setPending(null)
			await refresh()
		} catch {
			setError(t('admin.steam.wishlist.importError'))
		} finally {
			setSaving(false)
		}
	}

	const importFromSteam = async () => {
		if (steamImporting) return
		setSteamImporting(true)
		setError('')
		setResult(null)
		try {
			setResult(await steamService.importWishlistFromSteam())
			await refresh()
		} catch (failure) {
			const code = failure instanceof Error && 'code' in failure ? failure.code : undefined
			setError(
				code === 'steamWishlistBlocked'
					? t('admin.steam.wishlist.steamImportBlocked')
					: code === 'steamWishlistUnknown'
						? t('admin.steam.wishlist.steamImportUnknown')
						: t('admin.steam.wishlist.steamImportError')
			)
		} finally {
			setSteamImporting(false)
		}
	}

	const unchecked = <span className='steam-wishlist-unchecked'>{t('admin.steam.wishlist.notChecked')}</span>

	return (
		<section className='steam-wishlist-panel' aria-labelledby='steam-wishlist-title'>
			<header className='steam-wishlist-header'>
				<div>
					<h2 id='steam-wishlist-title'>{t('admin.steam.wishlist.title')}</h2>
					<p>{t('admin.steam.wishlist.subtitle')}</p>
				</div>
				<div className='steam-wishlist-total'>
					<strong>{items.length.toLocaleString()}</strong>
					<span>{t('admin.steam.wishlist.savedGames', { count: items.length })}</span>
				</div>
			</header>
			<div className='steam-wishlist-workspace'>
				<aside className='steam-wishlist-sidebar' aria-labelledby='steam-wishlist-analysis-title'>
					<section className='steam-wishlist-card steam-wishlist-analysis' aria-labelledby='steam-wishlist-analysis-title'>
						<div className='steam-wishlist-analysis-options'>
							<h3 id='steam-wishlist-analysis-title'>{t('admin.steam.wishlist.analysisTitle')}</h3>
							<label className='steam-wishlist-choice'>
								<input type='checkbox' disabled={active} checked={browserSources} onChange={(event) => setBrowserSources(event.target.checked)} />{' '}
								{t('admin.steam.wishlist.browserSources')}
							</label>
						</div>
						<div className='steam-wishlist-actions'>
							<label className='steam-wishlist-field'>
								{t('admin.steam.wishlist.market')}
								<select
									value={country}
									disabled={active}
									onChange={(event) => {
										setCountry(event.target.value)
										setPrices({})
										setPage(0)
									}}>
									{MARKETS.map((market) => (
										<option key={market.code} value={market.code}>
											{t(`admin.steam.wishlist.markets.${market.label}`)} ({market.code})
										</option>
									))}
								</select>
							</label>
							<button className='btn btn-primary btn-sm' disabled={loading || !items.length || startingAnalysis || active} onClick={() => void startAnalysis()}>
								{startingAnalysis ? t('admin.steam.wishlist.analysisStarting') : t('admin.steam.wishlist.analyzeAll')}
							</button>
							{job && active && (
								<button className='btn btn-secondary btn-sm' disabled={job.cancelRequested} onClick={() => void cancelAnalysis()}>
									{job.cancelRequested ? t('admin.steam.wishlist.cancelling') : t('admin.steam.wishlist.cancelAnalysis')}
								</button>
							)}
						</div>
					</section>
					<div className='steam-wishlist-tools'>
						<details className='steam-wishlist-card' open={(!loading && !items.length) || undefined}>
							<summary>{t('admin.steam.wishlist.importTitle')}</summary>
							<div className='steam-wishlist-tool-body'>
								<p>{t('admin.steam.wishlist.help')}</p>
								<div className='steam-wishlist-actions'>
									<button className='btn btn-secondary btn-sm' disabled={steamImporting || loading || saving} onClick={() => void importFromSteam()}>
										{steamImporting ? t('admin.steam.wishlist.steamImporting') : t('admin.steam.wishlist.importFromSteam')}
									</button>
									<label className='steam-wishlist-upload btn btn-secondary btn-sm'>
										{t('admin.steam.wishlist.selectFile')}
										<input
											type='file'
											accept='application/json,.json'
											disabled={steamImporting || saving}
											onChange={(event) => {
												void chooseFile(event.target.files?.[0])
												event.target.value = ''
											}}
										/>
									</label>
								</div>
							</div>
						</details>
						{(browserSources || combined) && (
							<details className='steam-wishlist-card steam-wishlist-pair'>
								<summary>{t('admin.steam.wishlist.pairTitle')}</summary>
								<div className='steam-wishlist-tool-body'>
									<p>{t('admin.steam.wishlist.pairDescription')}</p>
									<button className='btn btn-secondary btn-sm' onClick={() => void pairBrowser()}>
										{t('admin.steam.wishlist.pairBrowser')}
									</button>
									{pairing && (
										<div className='steam-wishlist-pair-code'>
											<label className='steam-wishlist-field'>
												{t('admin.steam.wishlist.pairHelp')}
												<textarea rows={2} readOnly value={pairing} onFocus={(event) => event.target.select()} />
											</label>
											<button className='btn btn-secondary btn-sm' onClick={() => void copyPairing(pairing)}>
												{t('admin.steam.wishlist.copyPairing')}
											</button>
											<span role='status'>{copyStatus}</span>
										</div>
									)}
								</div>
							</details>
						)}
					</div>
					{job && (
						<div className='steam-wishlist-job-progress' role='status'>
							<strong>{t(`admin.steam.wishlist.jobStates.${job.state}`)}</strong>
							{active && job.total > 0 && <progress aria-label={t('admin.steam.wishlist.analysisTitle')} value={job.processed} max={job.total} />}
							<span>{t('admin.steam.wishlist.progress', { processed: job.processed, total: job.total, succeeded: job.succeeded, unknown: job.unknown })}</span>
							{combined && (
								<span>
									{t('admin.steam.wishlist.providerProgress', {
										count: job.items.flatMap((item) => Object.values(item.sources ?? {})).filter((source) => source.status !== 'pending').length,
										total: job.total * 2,
									})}
								</span>
							)}
							{job.currentAppId && <span>{t('admin.steam.wishlist.currentApp', { appId: job.currentAppId })}</span>}
						</div>
					)}
					{pending && (
						<div className='steam-wishlist-import-actions'>
							<span>{t('admin.steam.wishlist.ready', { count: pending.items.length })}</span>
							<small>
								{pending.analysisCountry
									? t('admin.steam.wishlist.importRestoresAnalysis', { country: pending.analysisCountry })
									: t('admin.steam.wishlist.importDoesNotRestorePrices')}
							</small>
							<button className='btn btn-secondary btn-sm' disabled={saving} onClick={() => void importItems(false)}>
								{t('admin.steam.wishlist.merge')}
							</button>
							<button className='btn btn-primary btn-sm' disabled={saving || pending.complete === false} onClick={() => void importItems(true)}>
								{t('admin.steam.wishlist.replace')}
							</button>
						</div>
					)}
				</aside>
				<div className='steam-wishlist-main'>
					{loading && <p role='status'>{t('admin.steam.wishlist.loading')}</p>}
					{error && (
						<div role='alert' className='alert alert--error'>
							{error}
						</div>
					)}
					{result && (
						<p role='status'>
							{t('admin.steam.wishlist.imported', {
								total: result.total,
								added: result.added,
								updated: result.updated,
								removed: result.removed,
							})}{' '}
							{result.readStatus && t(`admin.steam.wishlist.readStatus.${result.readStatus}`)}{' '}
							{result.pagesRead != null && t('admin.steam.wishlist.pagesRead', { count: result.pagesRead })}
						</p>
					)}
					{!loading && !items.length && (
						<div className='steam-wishlist-empty'>
							<h3>{t('admin.steam.wishlist.empty')}</h3>
							<p>{t('admin.steam.wishlist.emptyHint')}</p>
						</div>
					)}
					{items.length > 0 && (
						<section className='steam-wishlist-results' aria-labelledby='steam-wishlist-results-title'>
							<header className='steam-wishlist-results-bar'>
								<h3 id='steam-wishlist-results-title'>{t('admin.steam.wishlist.resultsTitle')}</h3>
								<div className='steam-wishlist-actions' role='group' aria-label={t('admin.steam.wishlist.export')}>
									<button className='btn btn-secondary btn-sm' onClick={() => exportWishlist('json')} aria-label={`${t('admin.steam.wishlist.export')} (JSON)`}>
										JSON
									</button>
									<button className='btn btn-secondary btn-sm' onClick={() => exportWishlist('csv')} aria-label={`${t('admin.steam.wishlist.export')} (CSV)`}>
										CSV
									</button>
								</div>
							</header>
							<div className='steam-wishlist-toolbar steam-wishlist-actions'>
								<label className='steam-wishlist-field steam-wishlist-search'>
									{t('admin.steam.wishlist.searchGames')}
									<input
										type='search'
										value={search}
										onChange={(event) => {
											setSearch(event.target.value)
											setPage(0)
										}}
									/>
								</label>
								<label className='steam-wishlist-field'>
									{t('admin.steam.wishlist.sort')}
									<select
										value={sort}
										onChange={(event) => {
											setSort(event.target.value as WishlistSort)
											setDescending(false)
											setPage(0)
										}}>
										<option value='original'>{t('admin.steam.wishlist.sortOriginal')}</option>
										<option value='name'>{t('admin.steam.wishlist.game')}</option>
										<option value='discount'>{t('admin.steam.wishlist.sortDiscount')}</option>
										<option value='price'>{t('admin.steam.wishlist.sortPrice')}</option>
										<option value='steamState'>Steam · {t('admin.steam.wishlist.stateLabel')}</option>
										<option value='akp'>{t('admin.steam.wishlist.sortAkp')}</option>
										<option value='akpState'>AllKeyShop · {t('admin.steam.wishlist.stateLabel')}</option>
										<option value='archivedcatalog'>ArchivedCatalog · {t('admin.steam.wishlist.stateLabel')}</option>
										<option value='appId'>AppID</option>
										<option value='score'>{t('admin.steam.wishlist.sortScore')}</option>
										<option value='action'>{t('admin.steam.wishlist.sortAction')}</option>
									</select>
								</label>
								<button
									className='btn btn-secondary btn-sm'
									aria-label={t('admin.steam.wishlist.reverseSort')}
									aria-pressed={descending}
									onClick={() => {
										setDescending(!descending)
										setPage(0)
									}}>
									{descending ? '↓' : '↑'}
								</button>
								<details className='steam-wishlist-filter-panel'>
									<summary>
										{t('admin.steam.wishlist.filterSources')}
										{activeFilterCount > 0 && ` (${activeFilterCount})`}
									</summary>
									<div className='steam-wishlist-filters steam-wishlist-actions'>
										{FILTERS.map((column, index) => {
											const label = ['Steam', 'AllKeyShop', 'ArchivedCatalog', t('admin.steam.wishlist.recommendation')][index]
											const values = [...new Set(items.map((item) => filterValue(column, item.appId)))]
											if (column === 'action')
												for (const tier of ['superDeal', 'steamOpportunity']) {
													if (!values.includes(tier)) values.push(tier)
												}
											if (filters[column] && !values.includes(filters[column])) values.push(filters[column])
											const text = (value: string) =>
												t(`admin.steam.wishlist.${column === 'action' ? adviceLabelKey(value) : providerLabelKey(value)}`, {
													defaultValue: t('admin.steam.wishlist.states.unknown'),
												})
											return (
												<label key={column} className='steam-wishlist-field'>
													{label}
													<select
														value={filters[column] ?? ''}
														onChange={(event) => {
															setFilters({ ...filters, [column]: event.target.value })
															setPage(0)
														}}>
														<option value=''>{t('admin.steam.wishlist.allStates')}</option>
														{values
															.sort((a, b) => (column === 'action' ? recommendationPriority(a) - recommendationPriority(b) : 0) || text(a).localeCompare(text(b)))
															.map((value) => (
																<option key={value} value={value}>
																	{text(value)}
																</option>
															))}
													</select>
												</label>
											)
										})}
									</div>
								</details>
							</div>
							<div className='steam-wishlist-selection steam-wishlist-actions'>
								<label className='steam-wishlist-choice'>
									<input
										ref={setPageCheckbox}
										type='checkbox'
										checked={allVisibleSelected}
										disabled={!visibleItems.length}
										onChange={(event) =>
											selectItems(
												visibleItems.map((item) => item.appId),
												event.target.checked
											)
										}
									/>{' '}
									{t('admin.steam.wishlist.selectPage')}
								</label>
								{(query || activeFilterCount > 0) && (
									<button className='btn btn-secondary btn-sm' onClick={resetFilters}>
										{t('admin.steam.wishlist.resetFilters')}
									</button>
								)}
								{selectedIds.length > 0 && (
									<>
										<button className='btn btn-primary btn-sm' disabled={active || startingAnalysis} onClick={() => void startAnalysis(selectedIds)}>
											{t('admin.steam.wishlist.analyzeSelection', { count: selectedIds.length })}
										</button>
										<button className='btn btn-secondary btn-sm' onClick={() => setSelected(new Set())}>
											{t('admin.steam.wishlist.clearSelection')}
										</button>
									</>
								)}
							</div>
							{visibleItems.length > 0 ? (
								<div className='steam-wishlist-table-wrap'>
									<table className='steam-wishlist-table' role='table'>
										<thead role='rowgroup'>
											<tr role='row'>
												<th scope='col' aria-label={t('admin.steam.wishlist.selectPage')} />
												{(
													[
														['name', t('admin.steam.wishlist.game')],
														['price', 'Steam'],
														['akp', 'AllKeyShop'],
														['archivedcatalog', 'ArchivedCatalog'],
														['action', t('admin.steam.wishlist.recommendation')],
													] as const
												).map(([column, heading]) => (
													<th key={column} scope='col' role='columnheader' aria-sort={sort === column ? (descending ? 'descending' : 'ascending') : undefined}>
														<button type='button' onClick={() => changeSort(column)}>
															{heading}
															<span aria-hidden='true'>{sort === column ? (descending ? ' ↓' : ' ↑') : ' ↕'}</span>
														</button>
													</th>
												))}
												<th scope='col'>{t('admin.steam.wishlist.actions')}</th>
											</tr>
										</thead>
										<tbody role='rowgroup'>
											{visibleItems.map((item) => {
												const price = prices[item.appId]
												const sources = analysis[item.appId]?.sources
												const advice = adviceFor(item.appId)
												const displayPrice =
													price?.status === 'ok'
														? price.isFree
															? t('admin.steam.wishlist.free')
															: price.finalMinor != null && price.currency
																? formatPrice(price.finalMinor, price.currency)
																: t('admin.steam.wishlist.unavailable')
														: t(`admin.steam.wishlist.${providerLabelKey(price?.status ?? 'unchecked')}`, { defaultValue: t('admin.steam.wishlist.unknown') })
												return (
													<tr key={item.appId} role='row' data-selected={selected.has(item.appId)}>
														<td role='cell' className='steam-wishlist-select'>
															<label>
																<input
																	type='checkbox'
																	checked={selected.has(item.appId)}
																	aria-label={t('admin.steam.wishlist.selectGame', { name: item.name })}
																	onChange={(event) => selectItems([item.appId], event.target.checked)}
																/>
															</label>
														</td>
														<td role='cell' className='steam-wishlist-game'>
															<strong>{item.name}</strong>
															<small className='steam-wishlist-source-meta'>
																#{item.position + 1} · AppID {item.appId}
																{item.gdbGameId && ` · ${t('admin.steam.wishlist.inGdb', { id: item.gdbGameId })}`}
															</small>
														</td>
														<td role='cell' className='steam-wishlist-steam-price' data-label='Steam'>
															{!price ? (
																unchecked
															) : price.sourceUrl && price.status === 'ok' ? (
																<a href={price.sourceUrl} target='_blank' rel='noreferrer' title={new Date(price.checkedAt).toLocaleString()}>
																	<strong>{displayPrice}</strong>
																</a>
															) : (
																<span className='steam-wishlist-pill' data-status={price.status}>
																	{displayPrice}
																</span>
															)}
															{price?.status === 'ok' && !!price.discountPercent && <small className='steam-wishlist-discount'>−{price.discountPercent}%</small>}
															{price?.currency && (
																<small
																	className='steam-wishlist-source-meta'
																	title={
																		price.observedSince
																			? t('admin.steam.wishlist.observedSince', {
																					date: new Date(price.observedSince).toLocaleDateString(),
																				})
																			: undefined
																	}>
																	{price.observedLowMinor != null
																		? t('admin.steam.wishlist.observedLow', {
																				price: formatPrice(price.observedLowMinor, price.currency),
																			})
																		: t('admin.steam.wishlist.noObservedLow')}
																</small>
															)}
														</td>
														<td role='cell' data-label='AllKeyShop'>
															{renderSource(item, 'akp', sources?.akp)}
														</td>
														<td role='cell' data-label='ArchivedCatalog'>
															{renderSource(item, 'archivedcatalog', analysis[item.appId]?.isDlc ? { status: 'skipped', reason: 'dlc' } : sources?.archivedcatalog)}
														</td>
														<td role='cell' className='steam-wishlist-decision' data-label={t('admin.steam.wishlist.recommendation')}>
															<strong className='steam-wishlist-pill' data-action={advice.action}>
																{t(`admin.steam.wishlist.${adviceLabelKey(advice.action)}`)}
															</strong>
															{['steamOpportunity', 'superDeal'].includes(advice.action) && (
																<small className='steam-wishlist-source-meta'>{t(`admin.steam.wishlist.${advice.provisional ? 'provisionalDeal' : 'opportunityNote'}`)}</small>
															)}
															{advice.alternative && <small className='steam-wishlist-source-meta'>{t('admin.steam.wishlist.onlineAlternative')}</small>}
														</td>
														<td role='cell' className='steam-wishlist-game-actions'>
															<button className='steam-wishlist-add-link' disabled={active || startingAnalysis} onClick={() => void startAnalysis(item.appId)}>
																{t('admin.steam.wishlist.analyzeOne')}
															</button>
															{!item.gdbGameId && (
																<div className='steam-wishlist-import-actions'>
																	{addItem?.appId === item.appId ? (
																		<>
																			<label className='steam-wishlist-field'>
																				{t('admin.steam.wishlist.addStatus')}
																				<select value={statusId} disabled={adding} onChange={(event) => setStatusId(Number(event.target.value))}>
																					<option value={0}>{t('admin.steam.wishlist.chooseStatus')}</option>
																					{statuses.map((status) => (
																						<option key={status.id} value={status.id}>
																							{status.name}
																						</option>
																					))}
																				</select>
																			</label>
																			<button className='btn btn-primary btn-sm' disabled={!statusId || adding} onClick={() => void saveToGdb()}>
																				{t('admin.steam.wishlist.confirmAdd')}
																			</button>
																			<button className='btn btn-secondary btn-sm' disabled={adding} onClick={() => setAddItem(undefined)}>
																				{t('common.close')}
																			</button>
																		</>
																	) : (
																		<button className='steam-wishlist-add-link' disabled={adding} onClick={() => void prepareAdd(item)}>
																			{t('admin.steam.wishlist.addToGdb')}
																		</button>
																	)}
																</div>
															)}
														</td>
													</tr>
												)
											})}
										</tbody>
									</table>
								</div>
							) : (
								<div className='steam-wishlist-empty' role='status'>
									{t('admin.steam.wishlist.noMatches')}
								</div>
							)}
							<div className='steam-wishlist-pagination'>
								{filteredItems.length > 0 && (
									<span role='status'>
										{t('admin.steam.wishlist.resultRange', { first: firstRow + 1, last: Math.min(firstRow + pageSize, filteredItems.length), total: filteredItems.length })}
									</span>
								)}
								<label className='steam-wishlist-field'>
									{t('admin.steam.wishlist.rowsPerPage')}
									<select
										value={pageSize}
										onChange={(event) => {
											const size = Number(event.target.value)
											setPageSize(size)
											setPage(Math.floor(firstRow / size))
										}}>
										{PAGE_SIZES.map((size) => (
											<option key={size} value={size}>
												{size}
											</option>
										))}
									</select>
								</label>
								{pageCount > 1 && (
									<>
										<button className='btn btn-secondary btn-sm' disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>
											{t('admin.steam.wishlist.previous')}
										</button>
										<label className='steam-wishlist-field'>
											{t('admin.steam.wishlist.jumpPage')}
											<select value={visiblePage} onChange={(event) => setPage(Number(event.target.value))}>
												{Array.from({ length: pageCount }, (_, index) => (
													<option key={index} value={index}>
														{t('admin.steam.wishlist.page', { page: index + 1, total: pageCount })}
													</option>
												))}
											</select>
										</label>
										<button className='btn btn-secondary btn-sm' disabled={visiblePage + 1 === pageCount} onClick={() => setPage(visiblePage + 1)}>
											{t('admin.steam.wishlist.next')}
										</button>
									</>
								)}
							</div>
						</section>
					)}
				</div>
			</div>
		</section>
	)
}
