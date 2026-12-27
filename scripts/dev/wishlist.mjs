// Synthetic Steam wishlist covering every row state. Written straight into the
// temporary database: an analysis job would make the Api call real providers.
// Every title and AppID is invented.
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

const FIRST_APP_ID = 9_100_000
const day = 86_400_000
const stamp = (ageDays = 0) => new Date(Date.now() - ageDays * day).toISOString()
const sql = (ageDays) => stamp(ageDays).replace('T', ' ').replace('Z', '')

const akp = (finalMinor, extra = {}) => ({
	status: 'ok',
	finalMinor,
	currency: 'EUR',
	merchant: 'Keyhouse',
	region: 'EUROPE',
	sourceUrl: 'https://www.allkeyshop.com/blog/sample/',
	...extra,
})
const archivedcatalog = (variant = 'standard', extra = {}) => ({ status: 'ok', variant, sourceUrl: 'https://archived-source.invalid/sample/', ...extra })
const none = (reason = 'noExactMatch') => ({ status: 'unknown', reason })
const archive = {
	catalogSource: 'archivedcatalogDaily',
	archiveDetails: { size: 'from 12.4 GB', archivelinks: [`archivelink:?xt=urn:archiveid:${'a'.repeat(40)}&dn=sample`], tags: ['Adventure', 'Open world'] },
}

// A archive with its own size.
const sized = (size) => archivedcatalog('standard', { ...archive, archiveDetails: { ...archive.archiveDetails, size } })

// price: [finalMinor, discountPercent]; age: days since the check; before: the older price, as a factor of this one.
const CASES = [
	{ name: 'Amber Signal', price: [399, 85], before: 1.5, akp: akp(620), archivedcatalog: archivedcatalog('without', archive) },
	{ name: 'Harbor Chronicle', price: [599, 75], before: 1.5, akp: akp(899), gg: 449, archivedcatalog: none() },
	{ name: 'Willow Protocol', price: [2999, 25], akp: akp(1450), archivedcatalog: none(), gdb: true },
	{ name: 'Quartz Odyssey', price: [0, 0], free: true },
	{ name: 'Lantern Foundry', status: 'unavailable' },
	{ name: 'Meridian Tides', price: [4999, 0], akp: akp(4200), archivedcatalog: archivedcatalog('with') },
	{ name: 'Cinder Crossing' },
	{ name: 'The Extraordinary and Unabridged Chronicle of the Lighthouse Keeper Who Refused to Leave: Definitive Anniversary Collection' },
	{ name: 'Velvet Garden', status: 'error' },
	{ name: 'Tundra Signal', price: [1999, 50], akp: akp(1800), archivedcatalog: sized('28.7 GB'), age: 400 },
	{ name: 'Amber Odyssey', price: [3999, 20], akp: akp(2750, { previous: akp(2600) }), archivedcatalog: archivedcatalog('standard', archive) },
	{ name: 'Harbor Garden', price: [899, 70], akp: { ...akp(1200), unverifiedGift: { finalMinor: 525, currency: 'EUR', merchant: 'Giftmart' } }, archivedcatalog: none() },
	{ name: 'Orbit Foundry: Deep Field Expansion', price: [1499, 0], akp: akp(600), dlc: true },
	{ name: 'Willow Tides', price: [2499, 10], akp: akp(2600), archivedcatalog: sized('from 41.3 GB'), gdb: true },
	{
		name: 'Quartz Crossing',
		price: [1599, 20],
		failed: true,
		gg: 1190,
		akp: { status: 'blocked', reason: 'blocked', previous: akp(1290, { checkedAt: stamp(9) }) },
		archivedcatalog: { status: 'unavailable', reason: 'timeout' },
	},
	{ name: 'Lantern Protocol: A Name That Is Also Far Too Long For Any Narrow Column Or Phone Screen', price: [699, 65], akp: akp(540), archivedcatalog: archivedcatalog('unknown') },
	{ name: 'Meridian Signal', price: [2999, 0], akp: none('ambiguousOffer'), archivedcatalog: sized('3.2 GB'), online: true },
	{ name: 'Cinder Garden', price: [399, 20], before: 1.2, archivedcatalog: none() },
	{ name: 'Orbit Chronicle', price: [5999, 0], akp: akp(4450), archivedcatalog: sized('from 74.8 GB') },
	{ name: 'Velvet Protocol', price: [1999, 60], akp: akp(910), archivedcatalog: sized('9.6 GB') },
	{ name: 'Tundra Foundry', price: [2499, 35], akp: akp(1710), archivedcatalog: archivedcatalog('without', archive) },
	{ name: 'Harbor Tides', price: [999, 80], akp: akp(450), archivedcatalog: archivedcatalog('with', archive) },
	{ name: 'Lantern Odyssey', price: [3499, 30], akp: akp(2400), archivedcatalog: archivedcatalog('with', archive) },
	// gg.deals answered: nobody sells a key.
	{ name: 'Velvet Crossing', price: [167, 90], before: 1, gg: null, akp: { status: 'unavailable', reason: 'unreachable' }, archivedcatalog: none() },
	{ name: 'Meridian Garden', price: [1499, 45], akp: akp(990), archivedcatalog: sized('from 18.2 GB') },
]
const WORDS = ['Amber', 'Harbor', 'Orbit', 'Cinder', 'Willow', 'Quartz', 'Lantern', 'Meridian', 'Tundra', 'Velvet']
const NOUNS = ['Signal', 'Chronicle', 'Crossing', 'Garden', 'Protocol', 'Odyssey', 'Foundry', 'Tides']

function filler(index) {
	const name = `${WORDS[(index * 7) % WORDS.length]} ${NOUNS[(index * 5) % NOUNS.length]} ${Math.floor(index / 40) + 2}`
	// Most of a real list has never been analyzed.
	if (index % 3) return { name }
	const value = 499 + ((index * 137) % 5500)
	return {
		name,
		price: [value, (index * 5) % 80],
		akp: index % 2 ? akp(Math.round(value * 0.9)) : none(),
		archivedcatalog: index % 4 ? sized(`${2 + (index % 37)}.5 GB`) : none(),
		age: 1 + (index % 5),
	}
}

export function seedWishlist(database, { count = 24, username = 'Admin' } = {}) {
	const db = new DatabaseSync(database)
	try {
		db.exec('PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE')
		const user = db.prepare('SELECT id FROM user WHERE username = ?').get(username).id
		db.prepare('UPDATE user SET steam_id = ? WHERE id = ?').run('76561190000000000', user)
		const item = db.prepare(
			'INSERT INTO steam_wishlist_item (user_id, steam_app_id, name, position, first_imported_at, last_seen_at, updated_at, header_image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
		)
		const price = db.prepare(
			'INSERT INTO steam_wishlist_price_snapshot (user_id, steam_app_id, provider, country, status, final_minor, initial_minor, currency, discount_percent, is_free, source_url, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
		)
		const owned = db.prepare('SELECT id FROM game WHERE user_id = ? ORDER BY id LIMIT 2').all(user)
		const observations = []
		for (let index = 0; index < count; index++) {
			const row = CASES[index] ?? filler(index)
			const appId = FIRST_APP_ID + index
			const age = row.age ?? 0
			item.run(user, appId, row.name, index, sql(30), sql(0), sql(0), `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/0a1b/header.jpg`)
			if (row.gdb && owned.length) db.prepare('UPDATE game SET steam_app_id = ? WHERE id = ?').run(appId, owned.shift().id)
			if (row.price || row.status) {
				const [final, discount] = row.price ?? [null, null]
				// The newest row wins by id: the older observation, usually lower, goes in first.
				if (final > 0 && index % 2 === 0)
					price.run(
						user,
						appId,
						'steam',
						'ES',
						'ok',
						Math.round(final * (row.before ?? 0.8)),
						Math.round(final * 1.5),
						'EUR',
						20,
						0,
						`https://store.steampowered.com/app/${appId}/`,
						sql(age + 90)
					)
				price.run(
					user,
					appId,
					'steam',
					'ES',
					row.status ?? 'ok',
					final,
					final == null ? null : Math.round(final / (1 - discount / 100)),
					final == null ? null : 'EUR',
					discount,
					row.free ? 1 : 0,
					`https://store.steampowered.com/app/${appId}/`,
					sql(row.failed ? 9 : age)
				)
				if (row.failed) price.run(user, appId, 'steam', 'ES', 'unknown', null, null, null, null, null, null, sql(0))
			}
			const sources = Object.fromEntries(['akp', 'archivedcatalog'].filter((provider) => row[provider]).map((provider) => [provider, { checkedAt: stamp(age), ...row[provider] }]))
			if (Object.keys(sources).length || row.dlc)
				observations.push({
					appId,
					name: row.name,
					status: 'ok',
					isDlc: !!row.dlc,
					onlineHeavy: !!row.online,
					sources,
					...(row.gg !== undefined && {
						keyPrices: {
							...(row.gg && { keyshopMinor: row.gg }),
							storeMinor: (row.gg ?? 200) + 90,
							lowestKeyshopMinor: (row.gg ?? 1500) - 60,
							currency: 'EUR',
							sourceUrl: 'https://gg.deals/',
							checkedAt: stamp(row.failed ? 9 : age),
						},
					}),
				})
		}
		if (observations.length)
			db.prepare(
				"INSERT INTO steam_wishlist_analysis_job (id, user_id, client_request_id, request_hash, country, state, items_json, cancel_requested, revision, created_at, updated_at, finished_at) VALUES (?, ?, ?, 'seed', 'ES', 'completed', ?, 0, 0, ?, ?, ?)"
			).run(randomUUID().toUpperCase(), user, randomUUID().toUpperCase(), JSON.stringify(observations), sql(0), sql(0), sql(0))
		db.exec('COMMIT')
	} finally {
		db.close()
	}
}
