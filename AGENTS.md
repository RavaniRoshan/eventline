# AGENTS.md

Standing rules for every coding session in this repository.

## Development

- Work test-first: write one focused failing test (RED), commit it, implement the
  smallest clean solution (GREEN), commit it, then refactor with the suite green.
  Never rewrite history to make the TDD trail look better than it was.
- Keep one behavior per test. Tests assert observable behavior, not internals.
- The API is the authority for business rules. The UI may disable invalid actions
  but must never be the only enforcement.
- Run the focused test, then the full relevant suite, before claiming completion.

## Git and attribution

- Commit frequently with descriptive messages.
- Every AI-assisted commit carries a `Co-authored-by:` trailer naming the actual
  tool. Current tool identifier: `Kimi Code <kimi@users.noreply.github.com>`.
- Never invent commit dates, test results, screenshots, or AI conversations.

## Database safety

- Never run destructive commands against an unknown database.
- Integration tests run only against a dedicated test database whose URL name
  ends in `_test`; the harness fails fast otherwise.
- Migrations are applied with `prisma migrate deploy` in test and deployment
  environments. `migrate reset` is local-only.

## Security

- Never commit secrets, real credentials, tokens, or personal data.
- `.env` is local only; `.env.example` contains placeholders.
