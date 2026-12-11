import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';

import { Button } from '../components/Button.js';
import { TicketIcon } from '../components/Icons.js';
import { useAuth } from '../features/auth/AuthContext.js';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `-mb-px border-b-2 pb-1 text-sm transition-colors ${
    isActive
      ? 'border-accent font-semibold text-accent'
      : 'border-transparent text-muted hover:border-line-strong hover:text-ink'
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

  const initials = user.email.slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/events" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-paper">
              <TicketIcon className="h-4 w-4" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">Eventline</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-5">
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
            <span className="hidden items-center gap-2 text-sm text-muted sm:flex">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-card font-mono text-[11px] font-semibold text-accent"
              >
                {initials}
              </span>
              {user.email}
            </span>
            <Button variant="ghost" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-muted">
          <p>Eventline · fictional events · no payments collected</p>
          <p className="font-mono uppercase tracking-[0.08em]">
            Built for the Incubyte assessment
          </p>
        </div>
      </footer>
    </div>
  );
}
