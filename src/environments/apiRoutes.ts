/**
 * API endpoints configuration
 * Centralized location for all API routes used across the application
 */
export const apiRoutes = {
	home: { config: '/home/config', resolve: '/home/rows/resolve', games: (id: string) => `/home/rows/${encodeURIComponent(id)}/games` },
	collection: {
		statistics: '/collection/statistics',
		games: '/collection/games',
		goty: '/collection/goty',
		gotyYear: (year: number) => `/collection/goty/${year}`,
		randomGame: '/collection/random-game',
		recommendations: '/collection/recommendations/preview',
	},
	artworkImages: { proxy: '/artwork-images/proxy' },
	onboarding: { base: '/onboarding', start: '/onboarding/start', samples: '/onboarding/samples', keep: '/onboarding/samples/keep', views: '/onboarding/views' },
	metadataJobs: {
		base: '/metadata-autofill/jobs',
		current: '/metadata-autofill/jobs/current',
		byId: (id: string) => `/metadata-autofill/jobs/${encodeURIComponent(id)}`,
		action: (id: string, action: 'cancel' | 'retry' | 'dismiss' | 'accept-listed-critics') => `/metadata-autofill/jobs/${encodeURIComponent(id)}/${action}`,
		review: (id: string, gameId: number) => `/metadata-autofill/jobs/${encodeURIComponent(id)}/items/${gameId}/review`,
		keep: (id: string, gameId: number) => `/metadata-autofill/jobs/${encodeURIComponent(id)}/items/${gameId}/keep`,
	},
	/** Games endpoints */
	games: {
		base: '/games',
		summary: '/games/summary',
		byId: (id: number) => `/games/${id}`,
		status: (id: number) => `/games/${id}/status`,
		create: '/games',
		update: (id: number) => `/games/${id}`,
		delete: (id: number) => `/games/${id}`,
		metadataPreview: (id: number) => `/games/${id}/metadata/preview`,
		metadataApply: (id: number) => `/games/${id}/metadata/apply`,
		metadataArtworkPreferences: (id: number) => `/games/${id}/metadata/artwork-preferences`,
	},

	/** Game Status endpoints */
	gameStatus: {
		base: '/gamestatus',
		special: '/gamestatus/special',
		reassignSpecial: '/gamestatus/reassign-special',
		active: '/gamestatus/active',
		byId: (id: number) => `/gamestatus/${id}`,
		create: '/gamestatus',
		update: (id: number) => `/gamestatus/${id}`,
		delete: (id: number) => `/gamestatus/${id}`,
		reorder: '/gamestatus/reorder',
	},

	/** Game Platform endpoints */
	gamePlatform: {
		base: '/gameplatforms',
		active: '/gameplatforms/active',
		byId: (id: number) => `/gameplatforms/${id}`,
		create: '/gameplatforms',
		update: (id: number) => `/gameplatforms/${id}`,
		delete: (id: number) => `/gameplatforms/${id}`,
		reorder: '/gameplatforms/reorder',
	},

	/** Game Play With endpoints */
	gamePlayWith: {
		base: '/gameplaywith',
		active: '/gameplaywith/active',
		byId: (id: number) => `/gameplaywith/${id}`,
		create: '/gameplaywith',
		update: (id: number) => `/gameplaywith/${id}`,
		delete: (id: number) => `/gameplaywith/${id}`,
		reorder: '/gameplaywith/reorder',
	},

	/** Game Played Status endpoints */
	gamePlayedStatus: {
		base: '/gameplayedstatus',
		active: '/gameplayedstatus/active',
		byId: (id: number) => `/gameplayedstatus/${id}`,
		create: '/gameplayedstatus',
		update: (id: number) => `/gameplayedstatus/${id}`,
		delete: (id: number) => `/gameplayedstatus/${id}`,
		reorder: '/gameplayedstatus/reorder',
	},

	/** Data Export endpoints */
	dataExport: {
		gamesCSV: '/DataExport/games/csv',
		fullExport: '/DataExport/full',
		fullImport: '/DataExport/full',
		fullImportPreview: '/DataExport/full/preview',
		fullExportOmissions: '/DataExport/full/omissions',
		safetyCopies: '/DataExport/safety-copies',
		safetyCopy: (id: string) => `/DataExport/safety-copies/${encodeURIComponent(id)}`,
		previewSafetyCopyRestore: (id: string) => `/DataExport/safety-copies/${encodeURIComponent(id)}/preview`,
		restoreSafetyCopy: (id: string) => `/DataExport/safety-copies/${encodeURIComponent(id)}/restore`,
		selectiveExport: '/DataExport/selective-games-export',
		selectiveImport: '/DataExport/selective-games-import',
		zip: '/Export/zip',
		networkJobs: '/Export/network-jobs',
		currentNetworkJob: '/Export/network-jobs/current',
		cancelNetworkJob: (id: string) => `/Export/network-jobs/${id}/cancel`,
		analyzeFolders: '/DataExport/analyze-folders',
		analyzeDuplicateGames: '/DataExport/analyze-duplicate-games',
		deleteOrphanFolder: '/DataExport/orphan-folder',
		deleteDuplicateGame: (id: number) => `/DataExport/duplicate-games/${id}`,
		dismissDuplicateGames: '/DataExport/duplicate-games/dismiss',
		updateImageUrls: '/DataExport/update-image-urls',
		clearImageCache: '/DataExport/clear-image-cache',
	},

	/** Game Views endpoints */
	gameViews: {
		base: '/gameviews',
		byId: (id: number) => `/gameviews/${id}`,
		pin: (id: number) => `/gameviews/${id}/pin`,
		create: '/gameviews',
		update: (id: number) => `/gameviews/${id}`,
		delete: (id: number) => `/gameviews/${id}`,
	},

	/** Playlist endpoints */
	playlists: {
		base: '/playlists',
		preview: '/playlists/preview',
		shelves: '/playlists/shelves',
		byId: (id: number) => `/playlists/${id}`,
		create: '/playlists',
		duplicate: (id: number) => `/playlists/${id}/duplicate`,
		update: (id: number) => `/playlists/${id}`,
		delete: (id: number) => `/playlists/${id}`,
		reorder: '/playlists/reorder',
		pin: (id: number) => `/playlists/${id}/pin`,
		opened: (id: number) => `/playlists/${id}/opened`,
		fit: (id: number, gameId: number) => `/playlists/${id}/fit/${gameId}`,
		items: (id: number) => `/playlists/${id}/items`,
		addGames: (id: number) => `/playlists/${id}/items/batch`,
		removeGames: (id: number) => `/playlists/${id}/items/remove`,
		removeItem: (id: number, itemId: number) => `/playlists/${id}/items/${itemId}`,
		reorderItems: (id: number) => `/playlists/${id}/items/reorder`,
		export: (id: number, reference: 'id' | 'name') => `/playlists/${id}/export?reference=${reference}`,
		import: '/playlists/import',
	},

	/** Game Replay Type endpoints */
	gameReplayTypes: {
		base: '/gamereplaytypes',
		active: '/gamereplaytypes/active',
		special: '/gamereplaytypes/special',
		byId: (id: number) => `/gamereplaytypes/${id}`,
		create: '/gamereplaytypes',
		update: (id: number) => `/gamereplaytypes/${id}`,
		delete: (id: number) => `/gamereplaytypes/${id}`,
		reorder: '/gamereplaytypes/reorder',
	},

	/** Game Replay endpoints */
	gameReplays: {
		byGameId: (gameId: number) => `/games/${gameId}/replays`,
		byId: (gameId: number, id: number) => `/games/${gameId}/replays/${id}`,
	},

	/** Game History endpoints */
	gameHistory: {
		byGameId: (gameId: number) => `/games/${gameId}/history`,
		entryById: (gameId: number, entryId: number) => `/games/${gameId}/history/${entryId}`,
		global: '/games/history',
		adminGlobal: '/admin/history',
	},

	/** User endpoints */
	users: {
		login: '/users/login',
		refresh: '/users/refresh',
		logout: '/users/logout',
		setupStatus: '/users/setup-status',
		base: '/users',
		byId: (id: number) => `/users/${id}`,
		create: '/users',
		update: (id: number) => `/users/${id}`,
		delete: (id: number) => `/users/${id}`,
		changePassword: (id: number) => `/users/${id}/password`,
		sessions: '/users/me/sessions',
		session: (id: string) => `/users/me/sessions/${encodeURIComponent(id)}`,
	},

	householdIntegration: {
		authorize: '/integrations/household/v1/authorize',
	},

	backupSchedule: {
		base: '/backupschedule',
		runNow: '/backupschedule/run-now',
		adminUsers: '/backupschedule/admin/users',
		adminUser: (userId: number) => `/backupschedule/admin/${userId}`,
		adminRunNow: (userId: number) => `/backupschedule/admin/${userId}/run-now`,
	},

	/** Steam integration endpoints */
	steam: {
		authLogin: '/auth/steam/login',
		linkUrl: '/auth/steam/link-url',
		/** Exchange a short-lived one-time code for JWT + refresh token after Steam callback */
		exchange: (code: string) => `/auth/steam/exchange/${code}`,
		profile: '/steam/profile',
		unlink: '/steam/link',
		manualLink: '/steam/link/manual',
		library: '/steam/library',
		replays: '/steam/replays',
		importReplays: '/steam/replays/import',
		wishlist: '/steam/wishlist',
		importWishlist: '/steam/wishlist/import',
		importWishlistFromSteam: '/steam/wishlist/import-from-steam',
		wishlistPrices: '/steam/wishlist/prices',
		wishlistAnalysisJobs: '/steam/wishlist/analysis-jobs',
		currentWishlistAnalysisJob: '/steam/wishlist/analysis-jobs/current',
		wishlistAnalysisJob: (id: string) => `/steam/wishlist/analysis-jobs/${encodeURIComponent(id)}`,
		wishlistBrowser: (id: string) => `/steam/wishlist/analysis-jobs/${encodeURIComponent(id)}/browser`,
		import: '/steam/import',
		syncAll: '/steam/sync',
		syncJobs: '/steam/sync/jobs',
		currentSyncJob: '/steam/sync/jobs/current',
		syncJob: (id: string) => `/steam/sync/jobs/${encodeURIComponent(id)}`,
		syncGame: (gameId: number) => `/steam/sync/${gameId}`,
		achievements: (gameId: number) => `/steam/achievements/${gameId}`,
		achievementProgress: (gameId: number) => `/steam/achievements/${gameId}/progress`,
		appMetadata: (appId: number) => `/steam/app/${appId}/metadata`,
		appArtwork: (appId: number) => `/steam/app/${appId}/artwork`,
		linkGame: '/steam/link-game',
		matchSuggestions: '/steam/match-suggestions',
		storeMatchSuggestions: '/steam/store-match-suggestions',
		dateSuggestions: '/steam/date-suggestions',
		applyDateSuggestions: '/steam/date-suggestions/apply',
		dismissDateSuggestions: '/steam/date-suggestions/dismiss',
		dismissMatchSuggestions: '/steam/match-suggestions/dismiss',
		storeSearch: '/steam/store/search',
		storeAdd: '/steam/store/add',
	},
}
