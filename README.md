# Realtime Operations Dashboard

Demo-friendly operations dashboard for a fictional e-commerce platform: **live service health tiles**, an **incident event stream**, **WebSocket updates**, and **reconnect / stale-data UX**.

Built as portfolio showcase project #1 — realtime full-stack depth for interviews.

## Features

- Service health grid (healthy / degraded / down) with latency
- Live event stream with severity, service, and kind filters + text search
- WebSocket hub broadcasts `event` and `service_patch` envelopes
- Connection banner: reconnecting, disconnected, stale (15s threshold)
- HTTP snapshot fallback polls every 5s when WS is unavailable
- Dev event simulator + scripted scenarios (payment outage / recovery)

## Tech stack

- **Next.js 16** (App Router) + React 19 + TypeScript
- **PostgreSQL** + Prisma 7
- **WebSocket hub** (`ws`) — separate long-lived process
- **Upstash Redis** pub/sub (optional; in-memory bus for local dev)
- **Tailwind CSS v4** + shared design-system primitives ([`frontend-design-system-migration`](../frontend-design-system-migration))

## Quick start

```bash
npm install
cp .env.example .env   # edit DATABASE_URL (see below)
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `npm run dev` runs Next.js and the WebSocket hub together.

Use **Demo controls** (development only) to start the simulator or trigger a payment outage.

### Database — pick one

You **don’t need Docker**. Postgres is the only hard requirement.

**Option A — Homebrew Postgres (recommended if you already have it)**

```bash
brew install postgresql@14    # skip if installed
brew services start postgresql@14
createdb ops_dashboard
```

In `.env`:

```env
DATABASE_URL="postgresql://YOUR_MAC_USERNAME@localhost:5432/ops_dashboard"
```

**Option B — Docker**

```bash
docker compose up -d
```

Use the `5434` URL from `.env.example` (`ops` / `ops`).

**Option C — Neon (cloud, same as Archive Room)**

Create a free DB at [neon.tech](https://neon.tech), paste the connection string into `DATABASE_URL`.

### First-time DB setup

```bash
npm run db:migrate:deploy
npm run db:seed
```

## Scripts

| Script                   | Purpose                                      |
| ------------------------ | -------------------------------------------- |
| `npm run dev`            | Next.js + WebSocket hub                      |
| `npm run db:setup`       | Migrate + seed (create DB yourself first)    |
| `npm test`               | Vitest (service status rules)                |
| `npm run smoke:realtime` | WS hub broadcast smoke (hub must be running) |
| `npm run build`          | Production build                             |

## Environment

See [`.env.example`](.env.example). Key variables:

| Variable               | Purpose                                                    |
| ---------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`         | PostgreSQL connection                                      |
| `WS_PORT`              | WebSocket hub port (default `3001`)                        |
| `WS_HTTP_PORT`         | Hub internal HTTP broadcast port                           |
| `WS_HUB_INTERNAL_URL`  | Next.js → hub forward URL (local: `http://localhost:3002`) |
| `WS_INTERNAL_SECRET`   | Shared secret for hub `/internal/broadcast`                |
| `NEXT_PUBLIC_WS_URL`   | Browser WebSocket URL                                      |
| `UPSTASH_REDIS_REST_*` | Optional Redis pub/sub for multi-instance hub              |
| `SIMULATOR_SECRET`     | Guard simulator API in production                          |

## Deploy

| Component | Suggested host     |
| --------- | ------------------ |
| Dashboard | Vercel             |
| WS hub    | Railway / Fly.io   |
| Database  | Neon               |
| Redis     | Upstash (optional) |

Set `NEXT_PUBLIC_WS_URL=wss://your-hub.example.com` on Vercel.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for message schema, reconnect flow, and tradeoffs.

## Tradeoffs

1. **WebSocket hub vs serverless** — Vercel functions cannot hold persistent sockets; a small Node WS process handles live fan-out while Next.js serves UI + REST snapshot.
2. **Redis pub/sub vs in-memory** — Local dev uses in-process subscribers; production hub instances subscribe to Upstash for horizontal scale.
3. **Snapshot + stream** — Clients hydrate from `GET /api/dashboard/snapshot`, then merge WS patches; poll fallback covers hub outages.
4. **Simulated data** — No external APM in v1; scripted simulator keeps demos self-contained.

## License

Private portfolio project.
