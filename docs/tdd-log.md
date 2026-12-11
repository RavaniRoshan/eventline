# TDD log

Real observed evidence, recorded as the work happened. Every entry below refers to
actual commits; no history was rewritten or backdated.

## Genuine red → green cycles

| Slice                      | RED commit (observed failure)                | GREEN commit |
| -------------------------- | -------------------------------------------- | ------------ |
| Health endpoint            | `e78ea25` — 404 instead of 200               | `845060f`    |
| Registration + DB harness  | `c2ce999` — 404; harness truncation verified | `5649d64`    |
| Admin event creation       | `52ca17b` — 404                              | `328b62a`    |
| Upcoming event list        | `b55592e` — 404                              | `c4b6c27`    |
| Event search filters       | `e3c0843` — 404                              | `2288b23`    |
| Admin event update         | `a84e07e` — 404                              | `d6f3bfd`    |
| Logical event deletion     | `cf7daf3` — 404                              | `83a1603`    |
| Add seats                  | `38f0a1e` — 404                              | `651d3e5`    |
| Booking creation           | `ef224fd` — 404 (15 tests)                   | `4c170a8`    |
| My bookings                | `1e408a7` — 404                              | `5d7845b`    |
| Booking cancellation       | `111538e` — 404 (6 tests)                    | `f8750bf`    |
| Web money/datetime utils   | `f487883` — module missing                   | `9b124fb`    |
| Web API client             | `b54f1ce` — module missing                   | `384237d`    |
| Authentication UI          | `df022be` — placeholder page                 | `15e8a83`    |
| Catalogue + booking dialog | `da908c1` — placeholder page (9 tests)       | `977eef9`    |
| My bookings UI             | `2b39c48` — placeholder page                 | `8aa22f4`    |
| Admin management UI        | `f5601eb` — placeholder page                 | `c286ddc`    |
| HTTP hardening             | `5d4a909` — 4 of 6 failed                    | `e7fc4d6`    |

## Characterization, not red → green

These tests were written after the behavior already existed and passed on first
run. They are recorded honestly as characterization, not as TDD evidence:

- `0c28fcf` auth validation, duplicate registration (including a race), login.
- `59eb4ad` event creation rules (RBAC, duplicate code race, strict payloads).
- `5dd943f` booking concurrency, rollback and post-lock clock checks.
- `c4c76bd` cancellation concurrency, rollback and post-lock clock checks.
- `6adb39d` hostile-input and rendering-safety regressions.
- `8e44ba0`, `afef3f5` coverage-driven branch tests.
- `e23eb37` quick-preset and filter-chip behavior: the test was written
  after the interaction existed and initially asserted a rupee URL instead of
  the API's paise parameter; the expectation was corrected, not the product.

## Corrections made during cycles

- `328b62a`: the RED test expected `AWS-2026` for input `aw-2026`; normalization
  correctly produces `AW-2026`. The test was wrong and was fixed with the
  implementation.
- `0c28fcf`: the test truncation helper originally wiped
  `_prisma_migrations`, causing a later migration failure. The helper now
  excludes it; the dedicated test database was recreated.
- `977eef9`: two test fixture ambiguities (duplicate venue/price/seat text) were
  corrected; the product code was right.
- `afef3f5`: a test regex omitted the word "the"; the UI message was correct.
- `1c63bb0`: the real browser exposed a missing `AuthProvider` in the app entry
  that jsdom tests had supplied manually. Fixed in `apps/web/src/app/App.tsx`.
- `e23eb37`: a dialog screenshot looked translucent; inspection showed the
  capture landed mid-entrance animation, not a product defect. Playwright now
  emulates reduced motion so captures show settled states.

## Commit convention

Every AI-assisted commit carries
`Co-authored-by: Kimi Code <kimi@users.noreply.github.com>` after the message
body. RED commits are intentionally failing at their point in history; the final
HEAD and CI are green. Commit dates are the real wall-clock dates of the work.
