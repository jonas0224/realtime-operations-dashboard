'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardTitle } from '@/components/ui/card'

export function SimulatorToolbar() {
  const call = async (path: string, method: string) => {
    await fetch(path, { method })
  }

  return (
    <Card className="border-dashed border-[var(--color-brand)]/40 bg-[var(--color-surface)]">
      <CardTitle className="text-xs uppercase tracking-wide text-[var(--color-text-secondary)]">
        Demo controls
      </CardTitle>
      <CardContent className="mt-2 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void call('/api/simulator/start', 'POST')}
        >
          Start simulator
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void call('/api/simulator/start', 'DELETE')}
        >
          Stop simulator
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={() =>
            void fetch('/api/simulator/scenario', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ scenario: 'payments_down' }),
            })
          }
        >
          Trigger payment outage
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void fetch('/api/simulator/scenario', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ scenario: 'recovery' }),
            })
          }
        >
          Recover payments
        </Button>
      </CardContent>
    </Card>
  )
}
