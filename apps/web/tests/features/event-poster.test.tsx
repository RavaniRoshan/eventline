import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EventPoster } from '../../src/features/events/EventPoster.js';

function markup(code: string, category: string): string {
  return render(<EventPoster code={code} category={category} />).container.innerHTML;
}

describe('EventPoster', () => {
  it('is deterministic for the same event', () => {
    expect(markup('REACT-1', 'conference')).toBe(markup('REACT-1', 'conference'));
  });

  it('differs between event codes', () => {
    expect(markup('REACT-1', 'conference')).not.toBe(markup('JAZZ-1', 'conference'));
  });

  it('is decorative and draws a category-specific motif', () => {
    const { container } = render(<EventPoster code="JAZZ-1" category="concert" />);

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('data-motif', 'concert');
  });
});
