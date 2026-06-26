import { Redis } from '@upstash/redis'
import type { RealtimeEnvelope } from '@/lib/realtime-types'
import { OPS_BROADCAST_CHANNEL } from '@/lib/realtime-types'

type Listener = (message: RealtimeEnvelope) => void

const memoryListeners = new Set<Listener>()

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return new Redis({ url, token })
}

function publishMemory(message: RealtimeEnvelope) {
  for (const listener of memoryListeners) {
    listener(message)
  }
}

async function forwardToHub(message: RealtimeEnvelope): Promise<void> {
  const hubUrl = process.env.WS_HUB_INTERNAL_URL
  if (!hubUrl) return

  try {
    await fetch(`${hubUrl}/internal/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-ws-internal-secret': process.env.WS_INTERNAL_SECRET ?? 'dev-ws-internal',
      },
      body: JSON.stringify(message),
    })
  } catch (error) {
    console.error('[realtime-bus] hub forward failed', error)
  }
}

export async function publishRealtime(message: RealtimeEnvelope): Promise<void> {
  const redis = getRedis()
  const payload = JSON.stringify(message)

  if (redis) {
    await redis.publish(OPS_BROADCAST_CHANNEL, payload)
  }

  publishMemory(message)
  await forwardToHub(message)
}

export function subscribeRealtime(listener: Listener): () => void {
  memoryListeners.add(listener)
  return () => memoryListeners.delete(listener)
}

export function isRedisConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
}
