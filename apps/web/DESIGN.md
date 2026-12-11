# Eventline design system

**World: the listings desk.** An independent cultural listings magazine for a
fictional Indian city, rendered as software. Warm paper, dark ink, one deep
teal, serif headlines, monospaced metadata, hairline rules, generous margins.
No photography: every event receives a deterministic geometric poster derived
from its code and category, so the system is fully local and always coherent.

**Principles.**

1. Editorial hierarchy: one clear headline, quiet metadata, nothing shouting.
2. The event is the hero; chrome recedes.
3. Motion explains change; it never decorates idle state.
4. Accessible by construction, not by patch.
5. Precise details over more features.

## Tokens

- **Color** (light only): `paper #F7F4EE`, `card #FFFDF8`, `ink #1D1B17`,
  `muted #6B675F`, `line #DDD6C8`, `accent #0F5C5C`, `accent-strong #0A4242`,
  `accent-soft #E3EFEC`, `danger #9C3527`, `danger-soft #F6E3DF`,
  `success #2F6B46`, `success-soft #E4F0E7`, `warn #8A5A1F`, `warn-soft #F4E8D6`.
- **Type**: display = Iowan Old Style / Palatino / Georgia serif; body =
  system sans; metadata = `ui-monospace`. Scale 12, 13, 14, 16, 18, 22, 28, 36,
  48. Display tracking -0.02em, metadata uppercase tracking 0.08em.
- **Space**: 4 px base; component 8/12/16/24; section rhythm 32/48/64.
- **Shape**: 6 px controls, 12 px cards, 20 px sheets, 999 px badges.
- **Border**: 1 px `line`; focus 2 px `accent` with 2 px offset.
- **Elevation**: one soft shadow for overlays only; surfaces are otherwise flat.

## Status language

Always text plus tone, never color alone: `Confirmed` (success), `Cancelled`
(neutral), `Sold out` (neutral, disabled action), `Started` (neutral, disabled
action), low availability (warn), removed event (danger-soft).

## Components

Button (primary / secondary / ghost / danger), TextField with error and hint,
Badge, Dialog (centered on desktop, bottom sheet on mobile, focus-trapped,
Escape closes when not pending), EventPoster, SeatMeter, FilterChip, Skeleton,
EmptyState.

## Motion

150-220 ms ease-out on opacity and transform only. Cards may enter with a
small staggered rise; dialogs fade/scale in. `prefers-reduced-motion` removes
all transforms and staggering. No looping animation.

## Responsive

360/390 phone, 768 tablet, 1024/1280/1440 desktop. Single column below 640,
two columns at 640, three at 1280. Filter panel collapses into a disclosure on
phones. Admin rows become cards. Dialogs become bottom sheets below 640.
Touch targets at least 44 px. No horizontal page overflow at any width.

## Accessibility

WCAG AA contrast, visible focus, semantic landmarks, labels on every control,
`aria-live` for asynchronous results, dialog focus trap and restore, keyboard
operable throughout, skip link, no color-only meaning.
