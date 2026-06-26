import { NextRequest, NextResponse } from 'next/server'
import { isSimulatorRunning, startSimulator, stopSimulator } from '@/lib/simulator'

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

  const body = (await request.json().catch(() => ({}))) as { intervalMs?: number }
  const started = startSimulator(body.intervalMs ?? 2500)
  return NextResponse.json({ running: true, alreadyRunning: !started })
}

export async function DELETE(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const stopped = stopSimulator()
  return NextResponse.json({ running: isSimulatorRunning(), stopped })
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return NextResponse.json({ running: isSimulatorRunning() })
}
