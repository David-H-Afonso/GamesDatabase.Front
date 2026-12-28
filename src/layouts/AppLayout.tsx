import React from 'react'
import { Header } from './elements'
import { DataLoader } from '@/components/DataLoader'
import { CollectionDetailsProvider } from '@/components/Collection/CollectionDetailsProvider'
import { useAppSelector } from '@/store/hooks'

interface AppLayoutProps {
	children: React.ReactNode
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
	const columns = useAppSelector((state) => (state.theme.cardColumns === 3 ? 3 : 4))
	return (
		<CollectionDetailsProvider>
			<div className='app-layout gallery-app' data-card-columns={columns}>
				<DataLoader />
				<Header />
				<main id='main-content' className='app-layout__content' tabIndex={-1}>
					{children}
				</main>
			</div>
		</CollectionDetailsProvider>
	)
}
