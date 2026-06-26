import WebSocket from 'ws'

const WS_URL = process.env.SMOKE_WS_URL ?? 'ws://localhost:3001'
const HUB_HTTP = process.env.SMOKE_HUB_HTTP ?? 'http://localhost:3002'
const INTERNAL_SECRET = process.env.WS_INTERNAL_SECRET ?? 'dev-ws-internal'

async function waitForMessage(socket: WebSocket, timeoutMs = 8000) {
  return new Promise<{ type: string; version: number }>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WS message timeout')), timeoutMs)
    socket.once('message', (data) => {
      clearTimeout(timer)
      resolve(JSON.parse(String(data)) as { type: string; version: number })
    })
  })
}

async function main() {
  const socket = new WebSocket(WS_URL)
  await new Promise<void>((resolve, reject) => {
    socket.once('open', () => resolve())
    socket.once('error', reject)
  })

  const testEnvelope = {
    type: 'event' as const,
    version: 999_001,
    payload: {
      id: 'smoke-test',
      serviceId: 'smoke',
      serviceSlug: 'api-gateway',
      serviceName: 'API Gateway',
      severity: 'INFO' as const,
      kind: 'HEALTH_CHECK' as const,
      message: 'smoke broadcast',
      createdAt: new Date().toISOString(),
    },
  }

  const messagePromise = waitForMessage(socket)
  const broadcastRes = await fetch(`${HUB_HTTP}/internal/broadcast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ws-internal-secret': INTERNAL_SECRET,
    },
    body: JSON.stringify(testEnvelope),
  })

  if (!broadcastRes.ok) {
    throw new Error(`Hub broadcast failed: ${broadcastRes.status}`)
  }

  const received = await messagePromise
  if (received.version !== testEnvelope.version) {
    throw new Error('Version mismatch on broadcast')
  }

  socket.close()
  console.log('smoke:realtime OK — hub delivered envelope type', received.type)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
