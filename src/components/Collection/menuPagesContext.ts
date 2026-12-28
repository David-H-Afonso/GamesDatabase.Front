import { createContext } from 'react'

export interface MenuPagesValue {
	page: string | null
	setPage: (page: string | null) => void
}
export const MenuPagesContext = createContext<MenuPagesValue>({ page: null, setPage: () => {} })
