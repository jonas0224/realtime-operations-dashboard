import { describe, expect, it } from 'vitest'
import { deriveServiceStatus } from '@/lib/service-status'

describe('deriveServiceStatus', () => {
  const now = new Date('2026-06-26T12:00:00Z').getTime()

  it('marks DOWN after 3 critical events in 60s', () => {
    const events = [0, 10, 20].map((sec) => ({
      severity: 'CRITICAL' as const,
      kind: 'ERROR_SPIKE',
      createdAt: new Date(now - sec * 1000),
    }))
    expect(deriveServiceStatus(events, now)).toBe('DOWN')
  })

  it('marks DEGRADED on warn without enough criticals', () => {
    const events = [
      {
        severity: 'WARN' as const,
        kind: 'LATENCY',
        createdAt: new Date(now - 5_000),
      },
    ]
    expect(deriveServiceStatus(events, now)).toBe('DEGRADED')
  })

  it('marks HEALTHY after recovery kind', () => {
    const events = [
      {
        severity: 'INFO' as const,
        kind: 'RECOVERY',
        createdAt: new Date(now - 1_000),
      },
      {
        severity: 'CRITICAL' as const,
        kind: 'ERROR_SPIKE',
        createdAt: new Date(now - 90_000),
      },
    ]
    expect(deriveServiceStatus(events, now)).toBe('HEALTHY')
  })
})
