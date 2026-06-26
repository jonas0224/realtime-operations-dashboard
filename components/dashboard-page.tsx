'use client'

import { useMemo, useState } from 'react'
import type { EventSeverity } from '@/lib/realtime-types'
import { STALE_MS } from '@/lib/realtime-types'
import { useEventStream } from '@/hooks/use-event-stream'
import { ConnectionBanner } from '@/components/connection-banner'
import { EventStream } from '@/components/event-stream'
import { ServiceHealthGrid } from '@/components/service-health-grid'
import { SimulatorToolbar } from '@/components/simulator-toolbar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardTitle } from '@/components/ui/card'

const SEVERITIES: Array<EventSeverity | 'ALL'> = ['ALL', 'INFO', 'WARN', 'CRITICAL']

export function DashboardPage() {
  const { snapshot, connectionState, refresh, staleSeconds } = useEventStream()
  const [severity, setSeverity] = useState<EventSeverity | 'ALL'>('ALL')
  const [serviceSlug, setServiceSlug] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const filteredEvents = useMemo(() => {
    if (!snapshot) return []
    const q = search.trim().toLowerCase()
    return snapshot.events.filter((event) => {
      if (severity !== 'ALL' && event.severity !== severity) return false
      if (serviceSlug && event.serviceSlug !== serviceSlug) return false
      if (!q) return true
      return (
        event.message.toLowerCase().includes(q) ||
        event.serviceName.toLowerCase().includes(q) ||
        event.serviceSlug.toLowerCase().includes(q)
      )
    })
  }, [snapshot, severity, serviceSlug, search])

  if (!snapshot) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-[var(--color-text-secondary)]">
        Loading dashboard…
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <ConnectionBanner
        state={connectionState}
        onRefresh={() => void refresh()}
        staleSeconds={
          connectionState === 'stale' && staleSeconds != null ? staleSeconds : undefined
        }
      />

      <header className="border-b border-[var(--color-border)] px-4 py-4 md:px-6">
        <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">
          Realtime Operations Dashboard
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          E-commerce platform health — live event stream v{snapshot.version}
        </p>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 md:px-6 lg:grid-cols-[1fr_240px]">
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 text-sm font-medium text-[var(--color-text-secondary)]">
              Service health
            </h2>
            <ServiceHealthGrid
              services={snapshot.services}
              selectedSlug={serviceSlug}
              onSelect={setServiceSlug}
            />
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-medium text-[var(--color-text-secondary)]">
                Event stream
              </h2>
              {SEVERITIES.map((s) => (
                <button key={s} type="button" onClick={() => setSeverity(s)}>
                  <Badge variant={severity === s ? 'brand' : 'neutral'}>{s}</Badge>
                </button>
              ))}
            </div>
            <input
              type="search"
              placeholder="Search events…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-[var(--ref-radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
            />
            <EventStream events={filteredEvents} />
          </section>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardTitle>Alert summary</CardTitle>
            <CardContent className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Healthy</span>
                <Badge variant="success">{snapshot.summary.healthy}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Degraded</span>
                <Badge variant="warning">{snapshot.summary.degraded}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--color-text-secondary)]">Down</span>
                <Badge variant="error">{snapshot.summary.down}</Badge>
              </div>
              <div className="flex justify-between border-t border-[var(--color-border)] pt-2">
                <span className="text-[var(--color-text-secondary)]">Critical (window)</span>
                <span className="font-medium">{snapshot.summary.criticalEvents}</span>
              </div>
            </CardContent>
          </Card>

          {process.env.NODE_ENV === 'development' ? <SimulatorToolbar /> : null}

          <p className="text-xs text-[var(--color-text-secondary)]">
            Stale threshold: {STALE_MS / 1000}s without WS messages.
          </p>
        </aside>
      </main>
    </div>
  )
}
