import { Suspense } from 'react'
import { createBrowserRouter, createHashRouter, Navigate, type RouteObject } from 'react-router-dom'
import { AppLayout, EmptyLayout } from '@/layouts'
import Home from '@/components/Home/containers/Home'
import { Login, ProtectedRoute, PublicRoute, SteamCallback } from '@/components/Auth'
import { RouteError, NotFound } from '@/components/errors'
import AdminFallback from './AdminFallback'
import GameDeepLink from '@/components/Games/GameDeepLink'
import { HouseholdConsent } from '@/components/Integrations/HouseholdConsent'
import { CompanionConsent } from '@/components/Integrations/CompanionConsent'
import CollectionHome from '@/components/Collection/CollectionHome'
import HomeRowLibrary from '@/components/Collection/HomeRowLibrary'
import CollectionFallback from './CollectionFallback'
import { adoptLegacyAddress, pathFromLegacyHash, usesHashAddresses } from './legacyHash'
import { lazyPart } from '@/utils/lazyPart'

const Admin = lazyPart(() => import('@/components/Admin/containers/Admin'))
const WishlistPage = lazyPart(() => import('@/components/Admin/WishlistPage'))
const Playlists = lazyPart(() => import('@/components/Playlists/Playlists'))
const FocusMode = lazyPart(() => import('@/components/Focus/FocusMode'))
const CollectionStatistics = lazyPart(() => import('@/components/Collection/CollectionStatistics'))
const CollectionShelves = lazyPart(() => import('@/components/Collection/CollectionShelves'))

const routes: RouteObject[] = [
	{
		path: '/login',
		element: (
			<PublicRoute>
				<EmptyLayout>
					<Login />
				</EmptyLayout>
			</PublicRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<CollectionHome />
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/settings',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Home />
				</AppLayout>
			</ProtectedRoute>
		),
	},
	{
		path: '/focus',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Suspense fallback={<CollectionFallback />}>
						<FocusMode />
					</Suspense>
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/games/:id',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Home />
					<GameDeepLink />
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/library',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Home />
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/library/rows/:rowId',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<HomeRowLibrary />
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/statistics',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Suspense fallback={<CollectionFallback />}>
						<CollectionStatistics />
					</Suspense>
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/shelves',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Suspense fallback={<CollectionFallback />}>
						<CollectionShelves />
					</Suspense>
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/integrations/household/authorize',
		element: (
			<ProtectedRoute>
				<EmptyLayout>
					<HouseholdConsent />
				</EmptyLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/integrations/companion/authorize',
		element: (
			<ProtectedRoute>
				<EmptyLayout>
					<CompanionConsent />
				</EmptyLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/wishlist',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Suspense fallback={<CollectionFallback />}>
						<WishlistPage />
					</Suspense>
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	// Saved views became automatic playlists.
	{ path: '/admin/game-views', element: <Navigate to='/playlists' replace /> },
	{
		path: '/admin/*',
		element: (
			<ProtectedRoute>
				<Suspense fallback={<AdminFallback />}>
					<Admin />
				</Suspense>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/playlists',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Suspense fallback={<CollectionFallback />}>
						<Playlists />
					</Suspense>
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/playlists/:id',
		element: (
			<ProtectedRoute>
				<AppLayout>
					<Suspense fallback={<CollectionFallback />}>
						<Playlists />
					</Suspense>
				</AppLayout>
			</ProtectedRoute>
		),
		errorElement: <RouteError />,
	},
	{
		path: '/steam-callback',
		element: (
			<EmptyLayout>
				<SteamCallback />
			</EmptyLayout>
		),
	},
	{
		path: '*',
		element: (
			<EmptyLayout>
				<NotFound />
			</EmptyLayout>
		),
	},
]

const withHash = usesHashAddresses()
if (!withHash) adoptLegacyAddress()

export const router = withHash ? createHashRouter(routes) : createBrowserRouter(routes)

// An old link pasted while the app is open only changes the hash, without loading the page again.
if (!withHash)
	window.addEventListener('hashchange', () => {
		const path = pathFromLegacyHash(window.location.hash)
		if (path) void router.navigate(path, { replace: true })
	})
