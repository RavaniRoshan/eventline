import type { ReactNode } from 'react';

import { TicketIcon } from './Icons.js';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong bg-card/60 px-6 py-14 text-center">
      <div
        aria-hidden="true"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent"
      >
        <TicketIcon className="h-6 w-6" />
      </div>
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {description ? <p className="max-w-sm text-sm text-muted">{description}</p> : null}
      {action}
    </div>
  );
}
