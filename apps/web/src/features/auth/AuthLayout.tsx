import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="hidden flex-col justify-between bg-accent p-10 text-paper lg:flex">
        <Link to="/events" className="font-display text-2xl font-semibold tracking-tight">
          Eventline
        </Link>
        <div className="max-w-md space-y-4">
          <p className="font-display text-4xl leading-tight">
            Small stages, big rooms, one clear place to find them.
          </p>
          <p className="text-sm text-paper/75">
            A demo catalogue of fictional events. Bookings are records only; no payment is
            collected.
          </p>
        </div>
        <p className="text-xs text-paper/60">Built for the Incubyte craftsperson assessment.</p>
      </section>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-2">
            <Link
              to="/events"
              className="font-display text-xl font-semibold text-accent lg:hidden"
            >
              Eventline
            </Link>
            <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted">{subtitle}</p>
          </div>
          {children}
          <div className="border-t border-line pt-6 text-sm text-muted">{footer}</div>
        </div>
      </section>
    </main>
  );
}
