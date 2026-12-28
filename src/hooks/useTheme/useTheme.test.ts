import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { createElement, StrictMode, type ReactNode } from 'react'
import { createTestStore } from '@/test/utils/createTestStore'
import { createWrapperWithStore } from '@/test/utils/createWrapperWithStore'
import { useTheme } from './useTheme'

// jsdom does not implement globalThis.matchMedia — provide a minimal stub
Object.defineProperty(globalThis, 'matchMedia', {
	writable: true,
	value: vi.fn().mockImplementation((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})),
})

describe('useTheme', () => {
	let store: ReturnType<typeof createTestStore>

	beforeEach(() => {
		store = createTestStore()
		localStorage.clear()
	})

	afterEach(() => {
		localStorage.clear()
	})

	// ── Initial state ──────────────────────────────────────────────────────────

	it('returns correct initial state shape', () => {
		const { result } = renderHook(() => useTheme(), {
			wrapper: createWrapperWithStore(store),
		})

		expect(result.current.currentTheme).toBeDefined()
		expect(result.current.availableThemes).toBeInstanceOf(Array)
		expect(result.current.availableThemes.length).toBeGreaterThan(0)
		expect(result.current.cardStyle).toBeDefined()
	})

	it('availableThemes includes light and dark', () => {
		const { result } = renderHook(() => useTheme(), {
			wrapper: createWrapperWithStore(store),
		})

		expect(result.current.availableThemes).toContain('light')
		expect(result.current.availableThemes).toContain('dark')
	})

	// ── localStorage persistence ───────────────────────────────────────────────

	it('reads saved theme from localStorage on mount', () => {
		localStorage.setItem('theme', 'dark')

		const { result } = renderHook(() => useTheme(), {
			wrapper: createWrapperWithStore(store),
		})

		// After the effect fires, theme should be 'dark'
		expect(result.current.currentTheme).toBe('dark')
	})

	it('preserves saved appearance when StrictMode replays mount effects over a different persisted state', () => {
		localStorage.setItem('theme', 'steam')
		localStorage.setItem('cardStyle', 'row')
		const Wrapper = createWrapperWithStore(store)
		const { result } = renderHook(() => useTheme(), { wrapper: ({ children }: { children: ReactNode }) => createElement(StrictMode, null, createElement(Wrapper, { children })) })
		expect(result.current.currentTheme).toBe('steam')
		expect(result.current.cardStyle).toBe('row')
		expect(localStorage.getItem('theme')).toBe('steam')
		expect(localStorage.getItem('cardStyle')).toBe('row')
	})

	it('reads saved cardStyle from localStorage on mount', () => {
		localStorage.setItem('cardStyle', 'row')

		const { result } = renderHook(() => useTheme(), {
			wrapper: createWrapperWithStore(store),
		})

		expect(result.current.cardStyle).toBe('row')
	})

	it('ignores invalid cardStyle value from localStorage', () => {
		localStorage.setItem('cardStyle', 'invalid-style')

		const { result } = renderHook(() => useTheme(), {
			wrapper: createWrapperWithStore(store),
		})

		// cardStyle should remain at default, not 'invalid-style'
		expect(['card', 'row', 'cover']).toContain(result.current.cardStyle)
	})

	// ── System preference fallback ─────────────────────────────────────────────

	it('uses the default theme when nothing is saved, even if the system prefers dark', () => {
		// Override matchMedia to simulate prefers-color-scheme: dark
		Object.defineProperty(globalThis, 'matchMedia', {
			writable: true,
			value: vi.fn().mockImplementation((query: string) => ({
				matches: query === '(prefers-color-scheme: dark)',
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			})),
		})

		const darkStore = createTestStore()
		const { result } = renderHook(() => useTheme(), {
			wrapper: createWrapperWithStore(darkStore),
		})

		// initializeTheme should detect dark system preference
		expect(result.current.currentTheme).toBe('gta-iv')

		// Restore default stub (prefers-color-scheme: light)
		Object.defineProperty(globalThis, 'matchMedia', {
			writable: true,
			value: vi.fn().mockImplementation((query: string) => ({
				matches: false,
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			})),
		})
	})
})
