---
layout: ../../layouts/DocsLayout.astro
title: Getting started
description: Prerequisites, setup and the commands to run Eventline locally.
---

# Getting started

## Prerequisites

- Node.js 24 (the repository pins it in `.nvmrc`)
- npm 11
- PostgreSQL 16, either through Docker/Podman or installed natively

## Install and configure

```bash
git clone <repository-url> eventline
cd eventline
npm ci
cp .env.example .env
```

Edit `.env`:

- set a real `JWT_SECRET` (`openssl rand -hex 32`);
- keep `DATABASE_URL` and `TEST_DATABASE_URL` pointing at **different** database names,
  with the test name ending in `_test`;
- set `ADMIN_EMAIL` and `ADMIN_PASSWORD` to your own local admin credentials.

The API validates this configuration at startup and refuses to run with a short JWT
secret. The test harness refuses to truncate any database whose name does not end in
`_test`.

## Prepare the database

```bash
npm run db:up           # Docker Compose
# or: npm run db:up:podman
npm run db:migrate
npm run db:seed
npm run admin:create
```

`db:seed` inserts 11 fictional events and never resets existing inventory.
`admin:create` upserts an admin from the environment credentials.

## Run

```bash
npm run dev
# API: http://localhost:3000
# Web: http://localhost:5173
```

Create a normal account at `/register`, or sign in with the admin credentials to see the
Admin section. The docs site runs separately with `npm run dev:site`
(http://localhost:4321).

## Useful commands

| Command                                | Purpose                                                  |
| -------------------------------------- | -------------------------------------------------------- |
| `npm test`                             | API and web test suites                                  |
| `npm run test:e2e`                     | Playwright journeys against a real API and test database |
| `npm run test:coverage`                | Coverage for API and web                                 |
| `npm run lint` / `typecheck` / `build` | Static checks and production build                       |
| `npm run check`                        | Format, lint, typecheck, tests and build                 |

## Troubleshooting

- **Port already in use**: stop the other process or set `PORT` in `.env`.
- **Tests refuse to run**: `TEST_DATABASE_URL` is missing or its database name does not end
  in `_test`.
- **Prisma client types missing**: run `npm run db:generate -w @eventline/api` (also runs
  automatically on install).
