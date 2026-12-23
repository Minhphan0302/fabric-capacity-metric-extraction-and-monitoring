import { NavLink, Link, Outlet } from 'react-router-dom'
import { Activity, LayoutDashboard, Layers, Users } from 'lucide-react'

const links = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/workspace-adoption', label: 'Workspace Adoption', icon: Layers, end: false },
  { to: '/user-adoption', label: 'User Adoption', icon: Users, end: false },
]

export default function AppLayout() {
  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <Link className="app-brand" to="/" aria-label="Fabric Monitor home">
          <span className="brand-mark"><Activity size={22} aria-hidden="true" /></span>
          <span><strong>Fabric Monitor</strong><small>Capacity analytics</small></span>
        </Link>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => 'side-link' + (isActive ? ' active' : '')}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer"><span className="status-dot" />Synthetic dataset</div>
      </aside>
      <div className="app-main">
        <Outlet />
      </div>
    </div>
  )
}
