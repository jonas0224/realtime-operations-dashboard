import { prisma } from '@/lib/prisma'
import type { DashboardSnapshot, OpsEventDto, ServiceDto } from '@/lib/realtime-types'

const RECENT_EVENTS_LIMIT = 50

export async function ensureDashboardMeta() {
  await prisma.dashboardMeta.upsert({
    where: { id: 1 },
    create: { id: 1, version: 0 },
    update: {},
  })
}

export async function bumpVersion(): Promise<number> {
  await ensureDashboardMeta()
  const meta = await prisma.dashboardMeta.update({
    where: { id: 1 },
    data: { version: { increment: 1 } },
  })
  return meta.version
}

export async function getVersion(): Promise<number> {
  const meta = await prisma.dashboardMeta.findUnique({ where: { id: 1 } })
  return meta?.version ?? 0
}

function toServiceDto(service: {
  id: string
  slug: string
  displayName: string
  status: ServiceDto['status']
  lastEventAt: Date | null
  latencyMs: number
}): ServiceDto {
  return {
    id: service.id,
    slug: service.slug,
    displayName: service.displayName,
    status: service.status,
    lastEventAt: service.lastEventAt?.toISOString() ?? null,
    latencyMs: service.latencyMs,
  }
}

function toEventDto(event: {
  id: string
  serviceId: string
  severity: OpsEventDto['severity']
  kind: OpsEventDto['kind']
  message: string
  createdAt: Date
  service: { slug: string; displayName: string }
}): OpsEventDto {
  return {
    id: event.id,
    serviceId: event.serviceId,
    serviceSlug: event.service.slug,
    serviceName: event.service.displayName,
    severity: event.severity,
    kind: event.kind,
    message: event.message,
    createdAt: event.createdAt.toISOString(),
  }
}

export async function buildSnapshot(): Promise<DashboardSnapshot> {
  const [services, events, version] = await Promise.all([
    prisma.service.findMany({ orderBy: { displayName: 'asc' } }),
    prisma.opsEvent.findMany({
      take: RECENT_EVENTS_LIMIT,
      orderBy: { createdAt: 'desc' },
      include: { service: { select: { slug: true, displayName: true } } },
    }),
    getVersion(),
  ])

  const serviceDtos = services.map(toServiceDto)
  const eventDtos = events.map(toEventDto)

  return {
    version,
    services: serviceDtos,
    events: eventDtos,
    summary: {
      healthy: serviceDtos.filter((s) => s.status === 'HEALTHY').length,
      degraded: serviceDtos.filter((s) => s.status === 'DEGRADED').length,
      down: serviceDtos.filter((s) => s.status === 'DOWN').length,
      criticalEvents: eventDtos.filter((e) => e.severity === 'CRITICAL').length,
    },
  }
}

export { toServiceDto, toEventDto }
