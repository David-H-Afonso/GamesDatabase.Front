import { useEffect, useRef } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/store/hooks'
import { selectIsAdmin } from '@/store/features/auth/selector'
import { ADMIN_TABS } from './config/adminTabs'
import './AdminLayout.scss'
import { Header } from '@/layouts/elements/Header'

export const AdminLayout = () => {
	const { t } = useTranslation()
	const isAdmin = useAppSelector(selectIsAdmin)
	const tabs = ADMIN_TABS.filter((tab) => !tab.adminOnly || isAdmin)
	const nav = useRef<HTMLElement>(null)
	const { pathname } = useLocation()
	// On narrow screens the sections scroll sideways: bring the current one into view.
	useEffect(() => {
		const list = nav.current
		const current = list?.querySelector<HTMLElement>('.nav-link.active')
		if (!list || !current) return
		const outer = list.getBoundingClientRect(),
			inner = current.getBoundingClientRect()
		list.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2
	}, [pathname])

	return (
		<div className='admin-layout gallery-app'>
			<Header />
			<div className='admin-body'>
				<div className='admin-sidebar'>
					<h2>{t('admin.sidebarTitle')}</h2>
					<nav className='admin-nav' ref={nav}>
						{tabs.map((tab) => (
							<NavLink key={tab.path} to={tab.to} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
								<span className='nav-link__icon'>{tab.icon}</span>
								{t(tab.labelKey)}
							</NavLink>
						))}
					</nav>
					<div className='admin-build-info'>
						<span>
							v{__APP_VERSION__} · {__COMMIT_HASH__}
						</span>
						<span>{__BUILD_DATE__}</span>
					</div>
				</div>
				<main id='main-content' tabIndex={-1} className='admin-content'>
					<Outlet />
				</main>
			</div>
		</div>
	)
}

export default AdminLayout
