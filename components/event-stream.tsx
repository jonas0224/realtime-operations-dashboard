'use client'

import { formatDistanceToNow } from 'date-fns'
import type { EventSeverity, OpsEventDto } from '@/lib/realtime-types'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

function severityVariant(severity: EventSeverity) {
  switch (severity) {
    case 'CRITICAL':
      return 'error' as const
    case 'WARN':
      return 'warning' as const
    case 'INFO':
      return 'neutral' as const
  }
}

type Props = {
  events: OpsEventDto[]
}

export function EventStream({ events }: Props) {
  if (events.length === 0) {
    return (
      <Card className="p-6 text-center text-sm text-[var(--color-text-secondary)]">
        No events match your filters.
      </Card>
    )
  }

  return (
    <ul className="space-y-2">
      {events.map((event) => (
        <li key={event.id}>
          <Card className="p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={severityVariant(event.severity)}>{event.severity}</Badge>
                  <span className="text-xs font-medium text-[var(--color-text-primary)]">
                    {event.serviceName}
                  </span>
                  <span className="text-xs text-[var(--color-text-secondary)]">{event.kind}</span>
                </div>
                <p className="text-sm text-[var(--color-text-primary)]">{event.message}</p>
              </div>
              <time
                className="shrink-0 text-xs text-[var(--color-text-secondary)]"
                dateTime={event.createdAt}
              >
                {formatDistanceToNow(new Date(event.createdAt), { addSuffix: true })}
              </time>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  )
}
