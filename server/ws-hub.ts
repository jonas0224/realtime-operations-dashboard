import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import { subscribeRealtime } from '../lib/realtime-bus'
import type { RealtimeEnvelope } from '../lib/realtime-types'

const wsPort = Number(process.env.WS_PORT ?? 3001)
const httpPort = Number(process.env.WS_HTTP_PORT ?? 3002)
const internalSecret = process.env.WS_INTERNAL_SECRET ?? 'dev-ws-internal'

const wss = new WebSocketServer({ port: wsPort })
const clients = new Set<WebSocket>()

function broadcast(message: RealtimeEnvelope) {
  const payload = JSON.stringify(message)
  for (const client of clients) {
    if (client.readyState === client.OPEN) {
      client.send(payload)
    }
  }
}

wss.on('connection', (socket) => {
  clients.add(socket)
  socket.on('close', () => clients.delete(socket))
  socket.on('error', () => clients.delete(socket))
})

subscribeRealtime(broadcast)

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(chunk as Buffer))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/internal/broadcast') {
    if (req.headers['x-ws-internal-secret'] !== internalSecret) {
      res.writeHead(401)
      res.end('Unauthorized')
      return
    }
    try {
      const body = await readBody(req)
      const envelope = JSON.parse(body) as RealtimeEnvelope
      broadcast(envelope)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, clients: clients.size }))
    } catch {
      res.writeHead(400)
      res.end('Bad request')
    }
    return
  }

  res.writeHead(404)
  res.end('Not found')
}).listen(httpPort, () => {
  console.log(`[ws-hub] HTTP internal broadcast on http://localhost:${httpPort}`)
})

console.log(`[ws-hub] WebSocket on ws://localhost:${wsPort}`)

process.on('SIGINT', () => {
  wss.close()
  process.exit(0)
})
