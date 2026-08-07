# Architecture

## Overview

```mermaid
flowchart LR
  Browser[Browser dashboard]
  Next[Next.js on Vercel]
  Hub[WebSocket hub]
  PG[(PostgreSQL)]
  Redis[(Upstash Redis)]

  Browser -->|GET snapshot| Next
  Browser -->|WebSocket| Hub
  Next --> PG
  Next -->|publish| Redis
  Hub -->|subscribe| Redis
  Hub -->|broadcast| Browser
```

## Data model

- **Service** — monitored microservice (`slug`, `status`, `latencyMs`, `lastEventAt`)
- **OpsEvent** — incident/log row linked to a service
- **DashboardMeta** — monotonic `version` counter for sync

Status is derived from recent events (`lib/service-status.ts`):

- 3+ `CRITICAL` events within 60s → `DOWN`
- `WARN` or any critical below threshold → `DEGRADED`
- Latest `RECOVERY` kind → `HEALTHY`

## Realtime envelope

```ts
type RealtimeEnvelope =
  | { type: 'snapshot'; version: number; payload: DashboardSnapshot }
  | { type: 'event'; version: number; payload: OpsEventDto }
  | { type: 'service_patch'; version: number; payload: ServiceDto }
```

`version` increments on each write (`DashboardMeta`). Clients compare versions on reconnect.

## Client reconnect flow

1. `GET /api/dashboard/snapshot` on mount (sessionStorage cache for instant paint).
2. Open `NEXT_PUBLIC_WS_URL` with exponential backoff (max 30s).
3. On message: merge `event` or `service_patch`; update `lastMessageAt`.
4. If connected but no message for 15s → **stale** banner.
5. On tab visible: refetch snapshot; reconnect WS if needed.
6. If WS unavailable or reconnecting: poll snapshot every 5s.

## Event pipeline

1. Simulator or scenario API calls `emitOpsEvent()`.
2. Prisma writes `OpsEvent`, recalculates service status.
3. `bumpVersion()` updates `DashboardMeta`.
4. `publishRealtime()` sends to Redis channel `ops:broadcast` or in-memory listeners.
5. Next.js forwards to the WS hub via `POST /internal/broadcast` (`WS_HUB_INTERNAL_URL`) when hub runs as a separate process.
6. WS hub (`server/ws-hub.ts`) forwards to all connected clients.

## WebSocket hub

Standalone Node process using `ws`. Subscribes via `subscribeRealtime()` (in-memory bridge in dev; Redis in production when configured).

Run locally: `npm run dev` (concurrently with Next.js).

## API routes

| Route                     | Method          | Purpose                      |
| ------------------------- | --------------- | ---------------------------- |
| `/api/dashboard/snapshot` | GET             | Full dashboard state + ETag  |
| `/api/simulator/start`    | POST/DELETE/GET | Start/stop/status (guarded)  |
| `/api/simulator/scenario` | POST            | `payments_down` / `recovery` |

## Security notes (v1)

- No auth — demo/portfolio scope only.
- Simulator routes require `SIMULATOR_SECRET` header in production (or disabled outside dev).

## Future extensions

- SSE/poll-only mode for Vercel-only deploy without hub
- Operator ack workflow + audit log
- Real integrations (GitHub Actions, Sentry webhooks)
