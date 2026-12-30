export const AVAILABLE_THEMES = [
	'gallery',
	'light',
	'dark',
	'steam',
	'wolverine-classic',
	'wolverine-modern',
	'gta-vice-city',
	'gta-iv',
	'gta-v',
	'gta-vi',
	'nintendo',
	'playstation',
	'xbox',
] as const

/** What a new user sees. index.html applies it before the first paint: change both. */
export const DEFAULT_THEME = 'gta-iv'

export const THEME_FAMILY_BY_THEME: Record<string, string> = {
	'gallery': 'gallery',
	'light': 'light',
	'dark': 'dark',
	'steam': 'steam',
	'wolverine-classic': 'wolverine',
	'wolverine-modern': 'wolverine',
	'gta-v': 'gta',
	'gta-iv': 'gta',
	'gta-vice-city': 'gta',
	'gta-vi': 'gta',
	'nintendo': 'nintendo',
	'playstation': 'playstation',
	'xbox': 'xbox',
}

export const LEGACY_THEME_ALIASES: Record<string, string> = {
	original: 'gallery',
	wolverine: 'wolverine-classic',
	gta: 'gta-vice-city',
}

export const normalizeThemeKey = (theme?: string | null): string | null => {
	if (!theme) return null
	return LEGACY_THEME_ALIASES[theme] ?? theme
}

export const getThemeFamilyKey = (theme?: string | null): string | null => {
	const normalizedTheme = normalizeThemeKey(theme)
	if (!normalizedTheme) return null
	return THEME_FAMILY_BY_THEME[normalizedTheme] ?? null
}
