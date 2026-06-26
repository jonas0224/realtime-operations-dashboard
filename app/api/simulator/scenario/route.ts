import { NextRequest, NextResponse } from 'next/server'
import { runScenario } from '@/lib/simulator'

type Scenario = 'payments_down' | 'recovery'

function isScenario(value: unknown): value is Scenario {
  return value === 'payments_down' || value === 'recovery'
}

function authorized(request: NextRequest): boolean {
  const secret = process.env.SIMULATOR_SECRET
  if (!secret) return process.env.NODE_ENV === 'development'
  const header = request.headers.get('x-simulator-secret')
  return header === secret
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as { scenario?: unknown } | null
  if (!body || !isScenario(body.scenario)) {
    return NextResponse.json({ error: 'Invalid scenario' }, { status: 400 })
  }
  await runScenario(body.scenario)
  return NextResponse.json({ ok: true, scenario: body.scenario })
}
