import type { SVGProps } from 'react'

const paths = {
	home: 'M3 11 12 3 21 11 M5 10v11h14V10 M9 21v-7h6v7',
	library: 'M4 5h4v15H4z M10 5h4v15h-4z M16 5l4-1 3 14-4 1z',
	focus: 'M7.4 6.5h9.2a5 5 0 0 1 4.9 4.1l.9 4.7a2.7 2.7 0 0 1-4.7 2.3L15.4 15H8.6l-2.3 2.6a2.7 2.7 0 0 1-4.7-2.3l.9-4.7a5 5 0 0 1 4.9-4.1Z M8 9v3.4 M6.3 10.7h3.4',
	playlists: 'M5 4h11v16H3V4z M20 7v12 M7 8h5 M7 12h5 M7 16h3',
	wishlist: 'M12 20.5 4.6 13.2a4.7 4.7 0 0 1 6.6-6.6l.8.8.8-.8a4.7 4.7 0 0 1 6.6 6.6Z',
	statistics: 'M4 20V10h4v10 M10 20V4h4v16 M16 20V7h4v13 M2 21h20',
	search: 'M17.6 10.8a6.8 6.8 0 1 1-13.6 0 6.8 6.8 0 0 1 13.6 0 M16 16l4 4',
	plus: 'M12 5v14 M5 12h14',
	close: 'M6 6l12 12 M18 6 6 18',
	trash: 'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
	check: 'm5 12 4 4L19 6',
	select: 'M4 4h16v16H4z m4 8 3 3 5-6',
	bookmark: 'M6 3h12v18l-6-4-6 4V3Z',
	star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z',
	arrow: 'M5 12h14 m-5-5 5 5-5 5',
	external: 'M14 3h7v7 M21 3l-9 9 M10 3H3v18h18v-7',
	refresh: 'M20 4v6h-6 M4 20v-6h6 M5.5 8a7 7 0 0 1 11.6-3L20 8 M4 16l2.9 3A7 7 0 0 0 18.5 16',
	lock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
	unlock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 7.5-2 M12 14v3',
	back: 'M19 12H5 m5-5-5 5 5 5',
	up: 'm7 14 5-5 5 5',
	down: 'm7 10 5 5 5-5',
	next: 'm9 6 6 6-6 6',
	previous: 'm15 6-6 6 6 6',
	edit: 'm15 4 5 5 M4 20l5-1L21 7l-4-4L5 15l-1 5Z',
	copy: 'M8 8h13v13H8z M16 8V3H3v13h5',
	more: 'M5 12h.01 M12 12h.01 M19 12h.01',
	folder: 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z',
	filter: 'M4 7h8 m4 0h4 M4 17h3 m4 0h9 M16 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
	sort: 'M5 5v14 m-3-3 3 3 3-3 M11 6h10 M11 12h7 M11 18h4',
	cards: 'M3 4h18v16H3z M3 14h18',
	covers: 'M3 4h7v16H3z M14 4h7v16h-7z',
	row: 'M9 5h12 M9 12h12 M9 19h12 M3 3h3v4H3z M3 10h3v4H3z M3 17h3v4H3z',
	clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
	play: 'm8 4 12 8-12 8V4Z',
	pause: 'M8 5v14 M16 5v14',
	pin: 'M8 3h8 M9 3v6l-3 4v2h12v-2l-3-4V3 M12 15v7',
	trophy: 'M8 3h8v6a4 4 0 0 1-8 0V3Z M8 5H4v3a4 4 0 0 0 4 4 m8-7h4v3a4 4 0 0 1-4 4 M12 13v6 M8 21h8 M9 19h6',
	settings: 'M12 2.5 20.2 7.25v9.5L12 21.5l-8.2-4.75v-9.5Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
	palette: 'M12 3C7 3 3 6.9 3 11.9S6.9 21 11.7 21c1.5 0 2.3-1.1 1.9-2.4-.5-1.6.5-3 2.2-3h1.7c2.1 0 3.5-1.5 3.5-3.7C21 7 17 3 12 3Z',
	shelves: 'M3 11h18 M3 21h18 M5.5 11V4h4v7 M12.5 11V6h5v5 M6 21v-5h5v5 M14 21v-7h4v7',
	auto: 'm13 2-9 12h7l-1 8 10-13h-7l1-7Z',
	dice: 'M5 9.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z M8.6 6.2l2.6-2.6a2 2 0 0 1 2.8 0l6.4 6.4a2 2 0 0 1 0 2.8l-2.9 2.9',
	help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4 M12 17h.01',
	logout: 'M9 21H5V3h4 M16 17l5-5-5-5 M21 12H9',
	download: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
	archivelink: 'M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0Z M4 8h5 M15 8h5',
	shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z m-4 9 3 3 5-6',
} as const

/** Marks inside a shape, heavier than its outline so they read at 18 pixels. */
const dots: Partial<Record<CollectionIconName, string>> = {
	palette: 'M7.6 12.2h.01 M9.4 8h.01 M13.9 7h.01 M17.1 10.4h.01',
	focus: 'M14.6 11.9h.01 M17.2 9.6h.01',
	dice: 'M6.2 12.7h.01 M10.8 12.7h.01 M8.5 15h.01 M6.2 17.3h.01 M10.8 17.3h.01 M14.6 7.6h.01 M17 10h.01',
}

export type CollectionIconName = keyof typeof paths
export const CollectionIcon = ({ name, ...props }: SVGProps<SVGSVGElement> & { name: CollectionIconName }) => (
	<svg
		className='gdb-icon'
		viewBox='0 0 24 24'
		width='20'
		height='20'
		fill='none'
		stroke='currentColor'
		strokeWidth={name === 'more' ? 2.6 : 1.7}
		strokeLinecap='round'
		strokeLinejoin='round'
		aria-hidden='true'
		{...props}>
		<path d={paths[name]} />
		{dots[name] && <path d={dots[name]} strokeWidth={2.3} />}
	</svg>
)
