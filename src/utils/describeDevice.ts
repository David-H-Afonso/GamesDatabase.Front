const BROWSERS: [RegExp, string][] = [
	[/Electron\//, 'Games Database Desktop'],
	[/Edg(A|iOS)?\//, 'Edge'],
	[/OPR\//, 'Opera'],
	[/(Firefox|FxiOS)\//, 'Firefox'],
	[/(Chrome|CriOS)\//, 'Chrome'],
	[/Safari\//, 'Safari'],
]
const SYSTEMS: [RegExp, string][] = [
	[/Android/, 'Android'],
	[/iPhone/, 'iPhone'],
	[/iPad/, 'iPad'],
	[/Windows/, 'Windows'],
	[/Mac OS X|Macintosh/, 'Mac'],
	[/Linux/, 'Linux'],
]

/** Turns a browser identification into something like "Chrome · Windows"; null when nothing is recognised. */
export const describeDevice = (userAgent?: string | null): string | null => {
	const find = (options: [RegExp, string][]) => options.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1]
	return [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(' · ') || null
}
