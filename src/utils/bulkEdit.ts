import type { BulkUpdateGameDto } from '@/models/api/Game'

const numbers = ['statusId', 'platformId', 'playedStatusId', 'grade'] as const
const texts = ['started', 'finished', 'released', 'developer', 'manualCompletion', 'comment'] as const
const flags = ['favorite', 'isCheaperByKey'] as const
const fields = [...numbers, ...texts, ...flags]
export type BulkTextField = (typeof fields)[number]

/** An empty text leaves the field of every game as it is; null empties it. */
export type BulkEditDraft = Record<BulkTextField, string | null> & {
	playWithIds: number[] | null
	playWithMode: NonNullable<BulkUpdateGameDto['playWithMode']>
	commentMode: NonNullable<BulkUpdateGameDto['commentMode']>
}

export const emptyBulkEditDraft: BulkEditDraft = {
	...(Object.fromEntries(fields.map((field) => [field, ''])) as Record<BulkTextField, string>),
	playWithIds: [],
	playWithMode: 'add',
	commentMode: 'append',
}

const isSet = (value: string | null) => value === null || value.trim() !== ''
const peopleChange = (draft: BulkEditDraft) => draft.playWithIds === null || draft.playWithIds.length > 0

export const bulkEditCount = (draft: BulkEditDraft) => fields.filter((field) => isSet(draft[field])).length + Number(peopleChange(draft))

/** Only what was chosen: the API leaves everything else alone. */
export const bulkEditChanges = (draft: BulkEditDraft): Omit<BulkUpdateGameDto, 'gameIds'> => {
	const changes: Record<string, unknown> = {}
	const clear: string[] = []
	for (const field of fields) {
		const value = draft[field]
		if (!isSet(value)) continue
		if (value === null) clear.push(field)
		else changes[field] = (numbers as readonly string[]).includes(field) ? Number(value) : (flags as readonly string[]).includes(field) ? value === 'true' : value.trim()
	}
	if (changes.comment) changes.commentMode = draft.commentMode
	if (draft.playWithIds === null) clear.push('playWithIds')
	else if (draft.playWithIds.length) Object.assign(changes, { playWithIds: draft.playWithIds, playWithMode: draft.playWithMode })
	return clear.length ? { ...changes, clear } : changes
}
