'use client'

import type { ConnectionState } from '@/hooks/use-event-stream'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cx } from '@/components/ui/utils'

const LABEL: Record<ConnectionState, string> = {
  connecting: 'Connecting…',
  connected: 'Live',
  reconnecting: 'Reconnecting…',
  disconnected: 'Realtime unavailable',
  stale: 'Data may be stale',
}

const VARIANT: Record<ConnectionState, 'success' | 'warning' | 'error' | 'neutral' | 'brand'> = {
  connecting: 'brand',
  connected: 'success',
  reconnecting: 'warning',
  disconnected: 'error',
  stale: 'warning',
}

type Props = {
  state: ConnectionState
  onRefresh?: () => void
  staleSeconds?: number
}

export function ConnectionBanner({ state, onRefresh, staleSeconds }: Props) {
  if (state === 'connected') return null

  return (
    <div
      className={cx(
        'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm',
        state === 'disconnected' || state === 'stale'
          ? 'border-amber-500/30 bg-amber-500/10'
          : 'border-[var(--color-border)] bg-[var(--color-surface)]',
      )}
    >
      <div className="flex items-center gap-2">
        <Badge variant={VARIANT[state]}>{LABEL[state]}</Badge>
        {state === 'stale' && staleSeconds != null ? (
          <span className="text-[var(--color-text-secondary)]">
            No updates for {staleSeconds}s
          </span>
        ) : null}
        {state === 'disconnected' ? (
          <span className="text-[var(--color-text-secondary)]">
            Set NEXT_PUBLIC_WS_URL and run the WS hub for live updates.
          </span>
        ) : null}
      </div>
      {onRefresh ? (
        <Button size="sm" variant="secondary" onClick={onRefresh}>
          Refresh snapshot
        </Button>
      ) : null}
    </div>
  )
}
