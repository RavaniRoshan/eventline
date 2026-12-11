import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';

import { Button } from '../components/Button.js';
import { useAuth } from '../features/auth/AuthContext.js';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded px-1 py-1 text-sm transition-colors ${
    isActive ? 'font-semibold text-accent' : 'text-muted hover:text-ink'
  }`;

export function ProtectedLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
          <Link
            to="/events"
            className="font-display text-xl font-semibold tracking-tight text-ink"
          >
            Eventline
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-4">
            <NavLink to="/events" className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My bookings
            </NavLink>
            {user.role === 'ADMIN' ? (
              <NavLink to="/admin/events" className={navLinkClass}>
                Admin
              </NavLink>
            ) : null}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">{user.email}</span>
            <Button variant="secondary" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
