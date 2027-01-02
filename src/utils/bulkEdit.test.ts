import { bulkEditChanges, bulkEditCount, emptyBulkEditDraft } from './bulkEdit'

describe('bulkEdit', () => {
	it('sends nothing while every field stays the same', () => {
		expect(bulkEditChanges(emptyBulkEditDraft)).toEqual({})
		expect(bulkEditCount(emptyBulkEditDraft)).toBe(0)
		expect(bulkEditCount({ ...emptyBulkEditDraft, developer: '   ' })).toBe(0)
	})

	it('converts each chosen value and keeps zero and false', () => {
		const draft = {
			...emptyBulkEditDraft,
			statusId: '3',
			grade: '0',
			favorite: 'false',
			isCheaperByKey: 'true',
			developer: ' Studio ',
			finished: '2026-03-04',
			manualCompletion: 'full',
		}
		expect(bulkEditChanges(draft)).toEqual({
			statusId: 3,
			grade: 0,
			favorite: false,
			isCheaperByKey: true,
			developer: 'Studio',
			finished: '2026-03-04',
			manualCompletion: 'full',
		})
		expect(bulkEditCount(draft)).toBe(7)
	})

	it('lists the fields to empty and how the chosen people are applied', () => {
		expect(bulkEditChanges({ ...emptyBulkEditDraft, grade: null, playWithIds: null })).toEqual({ clear: ['grade', 'playWithIds'] })
		expect(bulkEditChanges({ ...emptyBulkEditDraft, playWithIds: [4], playWithMode: 'remove' })).toEqual({ playWithIds: [4], playWithMode: 'remove' })
	})

	it('keeps the comments that exist unless replacing them is chosen', () => {
		expect(bulkEditChanges({ ...emptyBulkEditDraft, comment: ' Coop ' })).toEqual({ comment: 'Coop', commentMode: 'append' })
		expect(bulkEditChanges({ ...emptyBulkEditDraft, comment: 'Coop', commentMode: 'replace' })).toEqual({ comment: 'Coop', commentMode: 'replace' })
		expect(bulkEditChanges({ ...emptyBulkEditDraft, comment: null })).toEqual({ clear: ['comment'] })
		expect(bulkEditChanges({ ...emptyBulkEditDraft, comment: '  ' })).toEqual({})
	})
})
