import type { EventSeverity, ServiceStatus } from '@/generated/prisma/client'

const CRITICAL_WINDOW_MS = 60_000
const CRITICAL_DOWN_THRESHOLD = 3
const WARN_DEGRADED_THRESHOLD = 1

export type RecentEvent = {
  severity: EventSeverity
  kind: string
  createdAt: Date
}

export function deriveServiceStatus(
  recentEvents: RecentEvent[],
  now = Date.now(),
): ServiceStatus {
  const inWindow = recentEvents.filter((e) => now - e.createdAt.getTime() <= CRITICAL_WINDOW_MS)

  const criticalCount = inWindow.filter((e) => e.severity === 'CRITICAL').length
  if (criticalCount >= CRITICAL_DOWN_THRESHOLD) return 'DOWN'

  const latest = recentEvents[0]
  if (latest?.kind === 'RECOVERY') return 'HEALTHY'

  const warnCount = inWindow.filter((e) => e.severity === 'WARN').length
  if (warnCount >= WARN_DEGRADED_THRESHOLD || criticalCount > 0) return 'DEGRADED'

  return 'HEALTHY'
}

export function statusLabel(status: ServiceStatus): string {
  switch (status) {
    case 'HEALTHY':
      return 'Healthy'
    case 'DEGRADED':
      return 'Degraded'
    case 'DOWN':
      return 'Down'
  }
}

export function severityRank(severity: EventSeverity): number {
  switch (severity) {
    case 'CRITICAL':
      return 3
    case 'WARN':
      return 2
    case 'INFO':
      return 1
  }
}
