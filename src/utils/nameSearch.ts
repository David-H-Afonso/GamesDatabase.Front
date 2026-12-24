import type { NameSearch } from '@/models/api/NameSearch'

export const cleanSearchTerms = (terms: readonly string[]) => [...new Set(terms.map((term) => term.trim()).filter(Boolean))]
export const createNameSearch = (value: Partial<NameSearch> = {}): NameSearch => ({
	version: 1,
	includeTerms: cleanSearchTerms(value.includeTerms ?? []),
	excludeTerms: cleanSearchTerms(value.excludeTerms ?? []),
	matchMode: value.matchMode === 'all' ? 'all' : 'any',
	caseSensitive: value.caseSensitive === true,
	accentSensitive: value.accentSensitive === true,
	matchType: value.matchType === 'exact' ? 'exact' : 'contains',
})
export const normalizeSearchText = (value: string, options: Pick<NameSearch, 'caseSensitive' | 'accentSensitive'> = { caseSensitive: false, accentSensitive: false }) => {
	let normalized = value.normalize('NFC')
	if (!options.accentSensitive) normalized = normalized.normalize('NFD').replace(/\p{M}/gu, '')
	return options.caseSensitive ? normalized : normalized.toLocaleLowerCase('es')
}
// Same rule as FoldPunctuation in the API: apostrophes, quotes and the dot of an acronym vanish,
// other punctuation separates words and the middle dot still separates fields.
const foldPunctuation = (normalized: string) =>
	normalized
		.replace(/["'`\u00B4\u02BC\u2018-\u201F\u2032\u00AB\u00BB]/g, '')
		.replace(/(?<![\p{L}\p{M}\p{N}+#&])(\p{L}\p{M}*)\./gu, '$1')
		.replace(/[^\p{L}\p{M}\p{N}+#&\u00B7]+/gu, ' ')
		.replace(/ *\u00B7 */g, ' \u00B7 ')
		.trim()
/** For what a person types to find something. Saved playlist rules are evaluated by the API, literally. */
export const matchesNameSearch = (name: string, input: Partial<NameSearch> = {}) => {
	const rule = createNameSearch(input),
		value = normalizeSearchText(name, rule),
		folded = foldPunctuation(value)
	const same = (text: string, part: string) => (rule.matchType === 'exact' ? text === part : text.includes(part))
	const hit = (term: string) => {
		const phrase = normalizeSearchText(term, rule)
		if (same(value, phrase)) return true
		const loose = foldPunctuation(phrase)
		return loose !== '' && same(folded, loose)
	}
	return !rule.excludeTerms.some(hit) && (!rule.includeTerms.length || (rule.matchMode === 'all' ? rule.includeTerms.every(hit) : rule.includeTerms.some(hit)))
}
export const hasSearchTerms = (rule?: Partial<NameSearch> | null) => Boolean(rule?.includeTerms?.some((term) => term.trim()) || rule?.excludeTerms?.some((term) => term.trim()))
