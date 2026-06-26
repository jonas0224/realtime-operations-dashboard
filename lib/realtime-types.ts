import type { EventKind, EventSeverity, ServiceStatus } from '@/generated/prisma/client'

export type { EventKind, EventSeverity, ServiceStatus }

export type RealtimeMessageType = 'snapshot' | 'event' | 'service_patch'

export type ServiceDto = {
  id: string
  slug: string
  displayName: string
  status: ServiceStatus
  lastEventAt: string | null
  latencyMs: number
}

export type OpsEventDto = {
  id: string
  serviceId: string
  serviceSlug: string
  serviceName: string
  severity: EventSeverity
  kind: EventKind
  message: string
  createdAt: string
}

export type DashboardSnapshot = {
  version: number
  services: ServiceDto[]
  events: OpsEventDto[]
  summary: {
    healthy: number
    degraded: number
    down: number
    criticalEvents: number
  }
}

export type RealtimeEnvelope =
  | { type: 'snapshot'; version: number; payload: DashboardSnapshot }
  | { type: 'event'; version: number; payload: OpsEventDto }
  | { type: 'service_patch'; version: number; payload: ServiceDto }

export const OPS_BROADCAST_CHANNEL = 'ops:broadcast'
export const STALE_MS = 15_000
export const RECONNECT_MAX_MS = 30_000
