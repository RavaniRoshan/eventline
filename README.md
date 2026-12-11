# Eventline

Event ticket booking system built for the Incubyte Software Craftsperson assessment.

This repository is being built test-first. See `docs/decisions.md` for engineering
decisions, `docs/traceability.md` for requirement-to-evidence mapping, and
`TEST_REPORT.md` for the final executed test results.

## Quickstart

```bash
npm ci
cp .env.example .env      # fill in your own values
npm run db:up            # or: npm run db:up:podman
npm run db:migrate
npm run db:seed
npm run dev:api          # http://localhost:3000
npm run dev:web          # http://localhost:5173
```

Full documentation is completed at the end of the build.
