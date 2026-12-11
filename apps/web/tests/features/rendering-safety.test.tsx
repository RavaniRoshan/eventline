import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EventCard } from '../../src/features/events/EventCard.js';
import type { EventDto } from '../../src/lib/types.js';

describe('event rendering safety', () => {
  it('renders hostile event names as text, never as markup', () => {
    const event: EventDto = {
      id: 'event-1',
      code: 'XSS-1',
      name: '<img src=x onerror="alert(1)">',
      venue: '<b>Venue</b>',
      category: 'concert',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      pricePaise: 100,
      capacity: 5,
      seatsAvailable: 5,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const { container } = render(
      <EventCard event={event} now={new Date()} onBook={() => undefined} />,
    );

    expect(screen.getByText('<img src=x onerror="alert(1)">')).toBeInTheDocument();
    expect(screen.getByText('<b>Venue</b>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });
});
