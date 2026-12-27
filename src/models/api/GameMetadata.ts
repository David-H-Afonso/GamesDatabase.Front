export type MetadataField = 'name' | 'released' | 'developer' | 'critic' | 'logo' | 'hero' | 'cover' | 'story' | 'completion'
export type MetadataArtworkProvider = 'steam' | 'steamgriddb' | 'launchbox' | 'official' | 'all'
export type MetadataArtworkRole = 'logo' | 'hero' | 'cover'
export type MetadataCriticProvider = 'Metacritic' | 'OpenCritic' | 'SteamDB'
export interface MetadataIdentity {
	source: string
	name: string
	url: string
	steamAppId?: number
	wikidataId?: string
	dekuDealsSlug?: string
	launchBoxId?: number
	steamGridDbId?: number
	releaseYear?: number | null
	platforms?: string[]
	imageUrl?: string | null
}
/** One game, with the identity each source gives it. */
export interface MetadataGameCandidate {
	name: string
	releaseYear?: number | null
	platforms: string[]
	imageUrl?: string | null
	selected: boolean
	sources: MetadataIdentity[]
}
export interface MetadataCandidate {
	field: MetadataField
	value: string | number
	current: string | number | null
	source: string
	url: string
	sourceHours?: number | null
	criticProvider?: MetadataCriticProvider | null
	currentCriticProvider?: MetadataCriticProvider | null
	criticUrl?: string | null
	criticScope?: 'steam-edition' | 'own-platform' | 'listed-platform' | null
	unchanged?: boolean
}
export interface MetadataArtworkOption {
	assetId: string
	role: MetadataArtworkRole
	steamGridDbId?: number | null
	value: string
	source: string
	url: string
	width?: number | null
	height?: number | null
	selectionToken?: string | null
}
export interface MetadataPreview {
	overwrite: boolean
	reviewVersion?: 1 | 2
	token?: string | null
	reviewExpiresInSeconds?: number | null
	matches: MetadataIdentity[]
	candidates?: MetadataGameCandidate[]
	fields: MetadataCandidate[]
	artworkOptions?: Partial<Record<MetadataArtworkRole, MetadataArtworkOption[]>>
	notices: string[]
}
export interface MetadataLookup {
	overwrite: boolean
	includeArtwork: boolean
	includeDurations?: boolean
	includeCritic?: boolean
	reviewVersion?: 1 | 2
	steamAppId?: number
	wikidataId?: string
	dekuDealsSlug?: string
	launchBoxId?: number
	steamGridDbId?: number
	artworkProvider?: MetadataArtworkProvider
	artworkProviders?: Exclude<MetadataArtworkProvider, 'all'>[]
	includeArtworkWordmarks?: boolean
	artworkRoles?: MetadataArtworkRole[]
	bestMatch?: boolean
	unified?: boolean
	searchName?: string
	confirmDekuDeals?: boolean
	refresh?: boolean
}
