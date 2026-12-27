// Synthetic library for the isolated environment. Every name is invented.
const WORDS = ['Amber', 'Harbor', 'Orbit', 'Cinder', 'Willow', 'Quartz', 'Lantern', 'Meridian', 'Tundra', 'Velvet']
const NOUNS = ['Signal', 'Chronicle', 'Crossing', 'Garden', 'Protocol', 'Odyssey', 'Foundry', 'Tides']
const ART = ['amber', 'harbor', 'orbit']

export async function seed({ api, web, games, uuid }) {
	let token = ''
	const call = async (path, body, method = body ? 'POST' : 'GET') => {
		const response = await fetch(`${api}${path}`, {
			method,
			headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
			body: body && JSON.stringify(body),
		})
		if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
		const answer = await response.text()
		return answer ? JSON.parse(answer) : null
	}
	token = (await call('/users/login', { username: 'Admin', password: '' })).token

	// The first-run tour would cover every screen.
	const onboarding = await call('/onboarding')
	await call('/onboarding', { revision: onboarding.revision, step: onboarding.step, enabled: false, complete: false }, 'PUT')

	const statuses = await call('/gamestatus/active')
	const platforms = await call('/gameplatforms/active')
	let playWith = await call('/gameplaywith/active')
	// More than ten options, so long selectors are exercised.
	for (const name of ['Alex', 'Robin', 'Sam', 'Noor', 'Online friends', 'Couch co-op', 'Family', 'Discord group', 'Charlie', 'Kim'].slice(playWith.length ? 2 : 0))
		if (!playWith.some((item) => item.name === name)) await call('/gameplaywith', { name, isActive: true, color: ['#24c2b7', '#c99aff', '#de4660', '#be9c23'][name.length % 4] })
	playWith = await call('/gameplaywith/active')

	const created = []
	for (let index = 0; index < games; index++) {
		const art = ART[index % ART.length]
		const year = 2014 + (index % 12)
		const finished = index % 3 === 0
		created.push(
			await call('/games', {
				creationRequestId: uuid(),
				// Some long ones, like the games of a saga.
				name: `${index % 5 === 1 ? 'The Legend of ' : ''}${WORDS[index % WORDS.length]}${index % 5 === 1 ? ': Dawn of the' : ''} ${NOUNS[(index * 3) % NOUNS.length]}${index >= 40 ? ` ${Math.floor(index / 40) + 1}` : ''}`,
				statusId: statuses[index % statuses.length].id,
				platformId: platforms[index % platforms.length].id,
				developer: `Studio ${WORDS[(index + 4) % WORDS.length]}`,
				grade: 40 + ((index * 7) % 61),
				critic: 55 + ((index * 11) % 41),
				story: 4 + (index % 30),
				completion: 10 + (index % 60),
				released: `${year}-0${1 + (index % 9)}-15`,
				started: finished ? `${2020 + (index % 7)}-03-02` : null,
				finished: finished ? `${2020 + (index % 7)}-0${4 + (index % 5)}-20` : null,
				comment: index % 4 === 0 ? 'Synthetic note used to check long text in cards and the editor.' : null,
				playWithIds: playWith.slice(index % 4, (index % 4) + (index % 3)).map((item) => item.id),
				logo: `${web}/sample-artwork/${art}-logo.svg`,
				hero: `${web}/sample-artwork/${art}-hero.svg`,
				cover: `${web}/sample-artwork/${art}-cover.svg`,
			})
		)
	}

	const playlist = await call('/playlists', { name: 'Weekend shortlist', isAutomatic: false })
	// One with its own images.
	await call('/playlists', {
		name: 'Waiting for my review',
		isAutomatic: true,
		heroUrl: `${web}/sample-artwork/${ART[0]}-hero.svg`,
		logoUrl: `${web}/sample-artwork/${ART[1]}-cover.svg`,
		rules: { hasReview: false, sortBy: 'Name' },
	})
	for (const game of created.slice(0, 8)) await call(`/playlists/${playlist.id}/items`, { gameId: game.id })
	// Enough lists and folders for the sidebar to be hard to use without its tools.
	const folders = []
	for (const name of ['Years', 'Sagas', 'Status and mood', 'With friends']) folders.push((await call('/playlists/groups', { name })).id)
	const automatic = [
		...[2026, 2025, 2024, 2023, 2022, 2021, 2020].map((year) => [`Played in ${year}`, 0, { playedYear: year, sortBy: 'Grade', sortDescending: true }]),
		...WORDS.slice(0, 8).map((word) => [
			`${word} saga`,
			1,
			{ nameSearch: { includeTerms: [word], excludeTerms: [], matchMode: 'any', matchType: 'contains' }, sortBy: 'Released' },
		]),
		['Backlog', 2, { statusIds: [statuses[0].id], sortBy: 'Name' }],
		['Short or very good', 2, { maxStory: 8, sortBy: 'Score', sortDescending: true, anyOf: [{ minGrade: 90 }, { minCritic: 92, excludedStatusIds: [statuses[0].id] }] }],
		['With a review', 2, { hasReview: true, sortBy: 'Updated', sortDescending: true }],
		['Couch and family', 3, { playWithIds: playWith.slice(0, 3).map((item) => item.id), sortBy: 'Name' }],
	]
	for (const [name, folder, rules] of automatic) {
		const list = await call('/playlists', { name, isAutomatic: true, rules })
		await call(`/playlists/${list.id}/move`, { groupId: folders[folder] })
	}
	return { token, gameIds: created.map((game) => game.id), playlistId: playlist.id, statusIds: statuses.map((status) => status.id) }
}
