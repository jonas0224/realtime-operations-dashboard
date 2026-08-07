import { prisma } from '@/lib/prisma'
import { ensureDashboardMeta } from '@/lib/dashboard-data'
import type { EventKind, EventSeverity } from '@/generated/prisma/client'

const SERVICES = [
  { slug: 'api-gateway', displayName: 'API Gateway' },
  { slug: 'payments', displayName: 'Payments' },
  { slug: 'search', displayName: 'Search' },
  { slug: 'inventory', displayName: 'Inventory' },
  { slug: 'notifications', displayName: 'Notifications' },
  { slug: 'auth', displayName: 'Auth' },
  { slug: 'checkout', displayName: 'Checkout' },
  { slug: 'analytics', displayName: 'Analytics' },
] as const

const SEED_EVENTS: Array<{
  slug: string
  severity: EventSeverity
  kind: EventKind
  message: string
  minutesAgo: number
}> = [
  {
    slug: 'api-gateway',
    severity: 'INFO',
    kind: 'DEPLOY',
    message: 'v2.14.0 deployed to production',
    minutesAgo: 120,
  },
  {
    slug: 'search',
    severity: 'WARN',
    kind: 'LATENCY',
    message: 'P95 latency at 420ms',
    minutesAgo: 45,
  },
  {
    slug: 'inventory',
    severity: 'INFO',
    kind: 'HEALTH_CHECK',
    message: 'Stock sync completed',
    minutesAgo: 30,
  },
  {
    slug: 'notifications',
    severity: 'INFO',
    kind: 'HEALTH_CHECK',
    message: 'Email queue drained',
    minutesAgo: 25,
  },
  {
    slug: 'auth',
    severity: 'WARN',
    kind: 'LATENCY',
    message: 'Token validation slow on edge region',
    minutesAgo: 18,
  },
  {
    slug: 'checkout',
    severity: 'INFO',
    kind: 'HEALTH_CHECK',
    message: 'Cart service healthy',
    minutesAgo: 15,
  },
  {
    slug: 'analytics',
    severity: 'INFO',
    kind: 'DEPLOY',
    message: 'ETL pipeline scheduled run OK',
    minutesAgo: 12,
  },
  {
    slug: 'payments',
    severity: 'WARN',
    kind: 'LATENCY',
    message: 'Elevated decline rate on card network',
    minutesAgo: 8,
  },
  {
    slug: 'api-gateway',
    severity: 'INFO',
    kind: 'HEALTH_CHECK',
    message: 'Rate limiter within thresholds',
    minutesAgo: 5,
  },
  {
    slug: 'search',
    severity: 'INFO',
    kind: 'RECOVERY',
    message: 'Index rebuild finished',
    minutesAgo: 3,
  },
]

async function main() {
  await ensureDashboardMeta()

  for (const svc of SERVICES) {
    await prisma.service.upsert({
      where: { slug: svc.slug },
      create: {
        slug: svc.slug,
        displayName: svc.displayName,
        status: 'HEALTHY',
        latencyMs: 50 + Math.floor(Math.random() * 80),
      },
      update: {},
    })
  }

  const existingEvents = await prisma.opsEvent.count()
  if (existingEvents === 0) {
    const now = Date.now()
    for (const row of SEED_EVENTS) {
      const service = await prisma.service.findUnique({ where: { slug: row.slug } })
      if (!service) continue
      const createdAt = new Date(now - row.minutesAgo * 60_000)
      await prisma.opsEvent.create({
        data: {
          serviceId: service.id,
          severity: row.severity,
          kind: row.kind,
          message: row.message,
          createdAt,
        },
      })
      await prisma.service.update({
        where: { id: service.id },
        data: { lastEventAt: createdAt },
      })
    }
  }

  console.log('Seed complete:', SERVICES.length, 'services')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
