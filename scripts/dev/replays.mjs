// Synthetic Steam Replays for the isolated environment: a long year and a short one. Every name is invented.
import { DatabaseSync } from 'node:sqlite'

const NAMES = [
	'Amber Signal',
	'Harbor Tides',
	'Orbit Garden',
	'Cinder Protocol',
	'Willow Odyssey',
	'Quartz Foundry',
	'Lantern Chronicle',
	'Meridian Crossing',
	'Tundra Signal',
	'Velvet Tides',
]
const HOURS = [139, 142, 56, 132, 152, 201, 203, 118, 105, 133, 84, 43]

const summary = (year, scale, count) => {
	const games = Array.from({ length: count }, (_, index) => ({
		appId: 900000 + index,
		name:
			index === 3
				? null
				: `${NAMES[index % NAMES.length]}${index < NAMES.length ? '' : ` ${Math.floor(index / NAMES.length) + 1}`}${index === 5 ? ': The Complete Anniversary Collection' : ''}`,
		headerImageUrl: null,
		seconds: 0,
		sessions: Math.max(1, Math.round(180 / (index + 2))),
		isNew: index % 2 === 0,
		isDemo: index === count - 1,
	}))
	const months = HOURS.map((hours, index) => {
		const played = games.filter((_, position) => position === index || (position + index) % 5 === 0)
		const weight = played.reduce((sum, game) => sum + 1 / (game.appId - 899999), 0)
		const seconds = Math.round(hours * scale * 3600)
		const share = Object.fromEntries(played.map((game) => [game.appId, Math.round(seconds / (game.appId - 899999) / weight)]))
		for (const game of played) game.seconds += share[game.appId]
		return { month: index + 1, seconds, sessions: Math.round(hours / 1.3), games: share }
	})
	return {
		seconds: months.reduce((sum, month) => sum + month.seconds, 0),
		sessions: months.reduce((sum, month) => sum + month.sessions, 0),
		newGames: games.filter((game) => game.isNew).length,
		demos: 1,
		achievements: Math.round(1064 * scale),
		rareAchievements: Math.round(91 * scale),
		gamesWithAchievements: Math.round(count / 2),
		longestStreakDays: Math.round(29 * scale),
		streakStart: `${year}-04-28`,
		shares: { deck: 176, controller: 557, linux: 196, windows: 9627, mac: 0, vr: 0 },
		average: { games: 4, achievements: 10, streakDays: 6 },
		releases: { new: 10, recent: 42, classic: 48, recentYears: 7 },
		months,
		games: games.sort((a, b) => b.seconds - a.seconds),
	}
}

export function seedReplays(path) {
	const db = new DatabaseSync(path)
	try {
		db.exec('PRAGMA busy_timeout = 5000')
		const user = db.prepare('SELECT id FROM user ORDER BY id LIMIT 1').get().id
		const insert = db.prepare('INSERT INTO steam_replay (user_id, year, data_json, fetched_at) VALUES (?, ?, ?, ?)')
		const date = new Date().toISOString().slice(0, 19).replace('T', ' ')
		insert.run(user, 2026, JSON.stringify(summary(2026, 1, 132)), date)
		insert.run(user, 2024, JSON.stringify(summary(2024, 0.2, 14)), date)
		// Some of the most played ones are also in the library.
		const owned = db.prepare('SELECT id FROM game WHERE user_id = ? ORDER BY id DESC LIMIT 40').all(user)
		const link = db.prepare('UPDATE game SET steam_app_id = ? WHERE id = ?')
		owned.forEach(({ id }, index) => link.run(900000 + index * 2, id))
	} finally {
		db.close()
	}
}
