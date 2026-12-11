---
layout: ../../layouts/DocsLayout.astro
title: Design system
description: The Eventline visual language across the app and this site.
---

# Design system

**The world: a listings desk.** An independent cultural listings magazine for a fictional
Indian city, rendered as software. Warm paper, dark ink, one deep teal, serif headlines,
monospaced metadata, hairline rules and generous margins. There is no photography: every
event receives a deterministic geometric poster derived from its code and category, so the
system is fully local and always coherent.

## Principles

1. Editorial hierarchy: one clear headline, quiet metadata, nothing shouting.
2. The event is the hero; chrome recedes.
3. Motion explains change; it never decorates idle state.
4. Accessible by construction, not by patch.
5. Precise details over more features.

## Tokens

- **Color**: paper `#F7F4EE`, card `#FFFDF8`, ink `#1D1B17`, muted `#6B675F`, line
  `#DDD6C8`, accent `#0F5C5C`, accent-soft `#E3EFEC`, danger `#9C3527`, success `#2F6B46`,
  warn `#8A5A1F`.
- **Type**: serif display (Iowan Old Style / Palatino / Georgia), system sans body,
  monospace metadata. Fluid scale from 0.7rem metadata to 7rem display.
- **Space**: 4 px base; 8/12/16/24 inside components; 32/48/64 between sections.
- **Shape**: 6 px controls, 12 px cards, 20 px sheets, full-round badges.
- **Elevation**: borders on surfaces; one soft shadow for overlays only.

## Posters

Each poster is an SVG composition seeded by `hash(code + category)`. The category chooses
the motif - concentric arcs for concerts, dot grids for conferences, diagonal bands for
sport, overlapping discs for theatre, stepped blocks for workshops, a mixed composition
otherwise - while the seed chooses the palette and geometry. The same event always renders
the same poster, in the app and on this site.

## Status language

Always text plus tone, never color alone: Confirmed, Cancelled, Sold out, Started, Selling
fast, Event removed.

## Motion

150-220 ms ease-out on opacity and transform; one authored entrance; scroll reveals only
where the browser supports scroll-driven animation; everything removed under
`prefers-reduced-motion`. This site also uses cross-document view transitions where
supported.

## Accessibility

WCAG AA contrast, visible focus, semantic landmarks, labels on every control, `aria-live`
for asynchronous results, focus trapped and restored in dialogs, keyboard operable
throughout, skip links and no color-only meaning.
