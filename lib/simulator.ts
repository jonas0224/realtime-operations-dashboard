import { prisma } from '@/lib/prisma'
import {
  bumpVersion,
  toEventDto,
  toServiceDto,
} from '@/lib/dashboard-data'
import { publishRealtime } from '@/lib/realtime-bus'
import { deriveServiceStatus } from '@/lib/service-status'
import type { EventKind, EventSeverity } from '@/generated/prisma/client'

const SIM_MESSAGES: Record<EventSeverity, string[]> = {
  INFO: [
    'Health check passed',
    'Deployment completed successfully',
    'Cache warmed for product catalog',
    'Background job finished',
  ],
  WARN: [
    'Elevated latency detected',
    'Error rate above baseline',
    'Queue depth increasing',
    'Memory usage at 78%',
  ],
  CRITICAL: [
    'Service unreachable — connection timeout',
    'Payment gateway returning 503',
    'Database connection pool exhausted',
    'Circuit breaker opened',
  ],
}

const KIND_BY_SEVERITY: Record<EventSeverity, EventKind> = {
  INFO: 'HEALTH_CHECK',
  WARN: 'LATENCY',
  CRITICAL: 'ERROR_SPIKE',
}

let simulatorTimer: ReturnType<typeof setInterval> | null = null

async function refreshServiceStatus(serviceId: string) {
  const recent = await prisma.opsEvent.findMany({
    where: { serviceId },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { severity: true, kind: true, createdAt: true },
  })

  const status = deriveServiceStatus(recent)
  const latencyMs =
    status === 'HEALTHY'
      ? 40 + Math.floor(Math.random() * 60)
      : status === 'DEGRADED'
        ? 120 + Math.floor(Math.random() * 200)
        : 0

  return prisma.service.update({
    where: { id: serviceId },
    data: { status, latencyMs, lastEventAt: new Date() },
  })
}

export async function emitOpsEvent(input: {
  serviceSlug: string
  severity: EventSeverity
  kind?: EventKind
  message: string
}) {
  const service = await prisma.service.findUnique({ where: { slug: input.serviceSlug } })
  if (!service) throw new Error(`Unknown service: ${input.serviceSlug}`)

  const event = await prisma.opsEvent.create({
    data: {
      serviceId: service.id,
      severity: input.severity,
      kind: input.kind ?? KIND_BY_SEVERITY[input.severity],
      message: input.message,
    },
    include: { service: { select: { slug: true, displayName: true } } },
  })

  const updatedService = await refreshServiceStatus(service.id)
  const version = await bumpVersion()

  const eventDto = toEventDto(event)
  const serviceDto = toServiceDto(updatedService)

  await publishRealtime({ type: 'event', version, payload: eventDto })
  await publishRealtime({ type: 'service_patch', version, payload: serviceDto })

  return { event: eventDto, service: serviceDto, version }
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]!
}

async function emitRandomEvent() {
  const services = await prisma.service.findMany()
  if (services.length === 0) return

  const service = pickRandom(services)
  const roll = Math.random()
  const severity: EventSeverity =
    roll > 0.92 ? 'CRITICAL' : roll > 0.7 ? 'WARN' : 'INFO'

  await emitOpsEvent({
    serviceSlug: service.slug,
    severity,
    message: pickRandom(SIM_MESSAGES[severity]),
  })
}

export function startSimulator(intervalMs = 2500) {
  if (simulatorTimer) return false
  simulatorTimer = setInterval(() => {
    void emitRandomEvent().catch(console.error)
  }, intervalMs)
  return true
}

export function stopSimulator() {
  if (!simulatorTimer) return false
  clearInterval(simulatorTimer)
  simulatorTimer = null
  return true
}

export function isSimulatorRunning() {
  return simulatorTimer !== null
}

export async function runScenario(scenario: 'payments_down' | 'recovery') {
  if (scenario === 'payments_down') {
    await emitOpsEvent({
      serviceSlug: 'payments',
      severity: 'CRITICAL',
      kind: 'ERROR_SPIKE',
      message: 'Payment gateway returning 503 — all transactions failing',
    })
    await emitOpsEvent({
      serviceSlug: 'payments',
      severity: 'CRITICAL',
      kind: 'ERROR_SPIKE',
      message: 'Stripe webhook delivery failing',
    })
    await emitOpsEvent({
      serviceSlug: 'payments',
      severity: 'CRITICAL',
      kind: 'ERROR_SPIKE',
      message: 'Circuit breaker opened for payments API',
    })
    return
  }

  await emitOpsEvent({
    serviceSlug: 'payments',
    severity: 'INFO',
    kind: 'RECOVERY',
    message: 'Payments API recovered — circuit breaker closed',
  })
}
