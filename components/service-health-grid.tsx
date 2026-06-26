'use client'

import type { ServiceDto } from '@/lib/realtime-types'
import { statusLabel } from '@/lib/service-status'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { cx } from '@/components/ui/utils'

function statusVariant(status: ServiceDto['status']) {
  switch (status) {
    case 'HEALTHY':
      return 'success' as const
    case 'DEGRADED':
      return 'warning' as const
    case 'DOWN':
      return 'error' as const
  }
}

function statusClass(status: ServiceDto['status']) {
  switch (status) {
    case 'HEALTHY':
      return 'status-healthy'
    case 'DEGRADED':
      return 'status-degraded'
    case 'DOWN':
      return 'status-down'
  }
}

type Props = {
  services: ServiceDto[]
  selectedSlug: string | null
  onSelect: (slug: string | null) => void
}

export function ServiceHealthGrid({ services, selectedSlug, onSelect }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {services.map((service) => (
        <button
          key={service.id}
          type="button"
          onClick={() => onSelect(selectedSlug === service.slug ? null : service.slug)}
          className="text-left"
        >
          <Card
            className={cx(
              'cursor-pointer transition hover:border-[var(--color-brand)]',
              statusClass(service.status),
              selectedSlug === service.slug && 'ring-2 ring-[var(--color-brand)]',
            )}
          >
            <CardTitle>{service.displayName}</CardTitle>
            <CardDescription className="font-mono text-[10px]">{service.slug}</CardDescription>
            <CardContent className="mt-2 flex items-center justify-between gap-2">
              <Badge variant={statusVariant(service.status)}>{statusLabel(service.status)}</Badge>
              <span className="text-xs text-[var(--color-text-secondary)]">
                {service.status === 'DOWN' ? '—' : `${service.latencyMs}ms`}
              </span>
            </CardContent>
          </Card>
        </button>
      ))}
    </div>
  )
}
