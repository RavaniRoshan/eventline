---
layout: ../../layouts/DocsLayout.astro
title: Introduction
description: What Eventline is, what it includes, and how to read these docs.
---

# Introduction

Eventline is a full-stack event ticket booking system: a React single-page app over a REST
API backed by PostgreSQL. It was built for the Incubyte Software Craftsperson assessment,
and every event in the demo data is fictional.

The product does one job completely: find an upcoming event, book a whole number of seats,
keep the receipt, and cancel before it starts if plans change. Admins manage events and seat
inventory behind the same API.

## What is included

- Registration and login with a 1-hour JWT, bcrypt password hashing and roles resolved
  from the database on every protected request.
- Upcoming event listing and search by name, venue, category, date range and price range.
- Admin event create, edit, logical delete and seat additions.
- Transactional booking with a price snapshot, booking history and exactly-once
  cancellation.
- A React/Tailwind SPA and this Astro documentation site.
- 122 API tests, 61 web tests and 3 real-browser journeys.

## What is deliberately not included

Payments, refunds, assigned seating, emails, QR tickets, password reset, social login,
queues, caching layers and a live deployment. The booking total is a record, not a charge.

## Reading order

Start with [Getting started](/docs/getting-started) to run it. Then
[Architecture](/docs/architecture) and [Booking transactions](/docs/transactions) for how
it is put together. [API reference](/docs/api), [Testing](/docs/testing),
[Design system](/docs/design) and [Decisions](/docs/decisions) cover the rest.

> This is a demo product. Events, venues and prices are fictional, and no payment is
> collected anywhere.
