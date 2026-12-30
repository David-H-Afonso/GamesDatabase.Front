import { describe, expect, it } from 'vitest'
import { DEFAULT_PLATFORM_ICON, PLATFORM_ICON_PRESETS } from './platformIcons'

describe('platformIcons', () => {
	it('serves the default and the preset icons as static files', () => {
		expect(DEFAULT_PLATFORM_ICON).toBe('/platform-icons/default.png')
		expect(PLATFORM_ICON_PRESETS.map((preset) => preset.id)).toEqual([
			'switch',
			'switch2',
			'epic',
			'gog',
			'ubisoft',
			'emulator',
			'itchio',
			'battlenet',
			'steam',
			'ea',
			'playstation',
			'xbox',
		])
		expect(PLATFORM_ICON_PRESETS.every((preset) => preset.logo.startsWith('/platform-icons/'))).toBe(true)
	})
})
