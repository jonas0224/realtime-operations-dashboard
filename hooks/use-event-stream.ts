'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  DashboardSnapshot,
  OpsEventDto,
  RealtimeEnvelope,
  ServiceDto,
} from '@/lib/realtime-types'
import { RECONNECT_MAX_MS, STALE_MS } from '@/lib/realtime-types'
import { readSnapshotCache, writeSnapshotCache } from '@/lib/snapshot-cache'

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'stale'

async function fetchSnapshot(): Promise<DashboardSnapshot> {
  const res = await fetch('/api/dashboard/snapshot', { cache: 'no-store' })
  if (!res.ok) throw new Error('Failed to load snapshot')
  return res.json() as Promise<DashboardSnapshot>
}

function getWsUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_WS_URL
  return url && url.length > 0 ? url : null
}

export function useEventStream() {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null)
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting')
  const [lastMessageAt, setLastMessageAt] = useState<number | null>(null)
  const [staleSeconds, setStaleSeconds] = useState<number | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const versionRef = useRef(0)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectAttemptRef = useRef(0)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const connectWsRef = useRef<() => void>(() => {})

  const applySnapshot = useCallback((next: DashboardSnapshot) => {
    versionRef.current = next.version
    setSnapshot(next)
    writeSnapshotCache(next)
    setLastMessageAt(Date.now())
  }, [])

  const mergeEvent = useCallback((event: OpsEventDto, version: number) => {
    setSnapshot((prev) => {
      if (!prev) return prev
      const events = [event, ...prev.events.filter((e) => e.id !== event.id)].slice(0, 50)
      const next = { ...prev, version, events }
      writeSnapshotCache(next)
      return next
    })
    versionRef.current = version
    setLastMessageAt(Date.now())
  }, [])

  const patchService = useCallback((service: ServiceDto, version: number) => {
    setSnapshot((prev) => {
      if (!prev) return prev
      const services = prev.services.map((s) => (s.id === service.id ? service : s))
      const summary = {
        healthy: services.filter((s) => s.status === 'HEALTHY').length,
        degraded: services.filter((s) => s.status === 'DEGRADED').length,
        down: services.filter((s) => s.status === 'DOWN').length,
        criticalEvents: prev.events.filter((e) => e.severity === 'CRITICAL').length,
      }
      const next = { ...prev, version, services, summary }
      writeSnapshotCache(next)
      return next
    })
    versionRef.current = version
    setLastMessageAt(Date.now())
  }, [])

  const handleEnvelope = useCallback(
    (envelope: RealtimeEnvelope) => {
      if (envelope.type === 'snapshot') {
        applySnapshot(envelope.payload)
        return
      }
      if (envelope.type === 'event') {
        mergeEvent(envelope.payload, envelope.version)
        return
      }
      if (envelope.type === 'service_patch') {
        patchService(envelope.payload, envelope.version)
      }
    },
    [applySnapshot, mergeEvent, patchService],
  )

  const loadSnapshot = useCallback(async () => {
    try {
      const data = await fetchSnapshot()
      if (data.version >= versionRef.current) {
        applySnapshot(data)
      }
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Snapshot failed')
    }
  }, [applySnapshot])

  const connectWs = useCallback(() => {
    const wsUrl = getWsUrl()
    if (!wsUrl) {
      setConnectionState('disconnected')
      return
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setConnectionState(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting')

    const socket = new WebSocket(wsUrl)
    wsRef.current = socket

    socket.onopen = () => {
      reconnectAttemptRef.current = 0
      setConnectionState('connected')
      void loadSnapshot()
    }

    socket.onmessage = (event) => {
      try {
        const envelope = JSON.parse(String(event.data)) as RealtimeEnvelope
        handleEnvelope(envelope)
        setConnectionState('connected')
      } catch {
        // Ignore malformed frames
      }
    }

    socket.onclose = () => {
      wsRef.current = null
      setConnectionState('reconnecting')
      const delay = Math.min(1000 * 2 ** reconnectAttemptRef.current, RECONNECT_MAX_MS)
      reconnectAttemptRef.current += 1
      reconnectTimerRef.current = setTimeout(() => connectWsRef.current(), delay)
    }

    socket.onerror = () => {
      socket.close()
    }
  }, [handleEnvelope, loadSnapshot])

  useEffect(() => {
    connectWsRef.current = connectWs
  }, [connectWs])

  useEffect(() => {
    const bootstrap = async () => {
      const cached = readSnapshotCache()
      if (cached) {
        versionRef.current = cached.version
        setSnapshot(cached)
      }
      await loadSnapshot()
      connectWsRef.current()
    }
    void bootstrap()

    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      wsRef.current?.close()
    }
  }, [loadSnapshot])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadSnapshot()
        if (wsRef.current?.readyState !== WebSocket.OPEN) connectWsRef.current()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [loadSnapshot])

  useEffect(() => {
    const timer = setInterval(() => {
      if (!lastMessageAt) {
        setStaleSeconds(undefined)
        return
      }
      const elapsed = Math.floor((Date.now() - lastMessageAt) / 1000)
      if (connectionState === 'connected' && Date.now() - lastMessageAt > STALE_MS) {
        setConnectionState('stale')
        setStaleSeconds(elapsed)
        return
      }
      if (connectionState === 'stale' && Date.now() - lastMessageAt <= STALE_MS) {
        setConnectionState('connected')
        setStaleSeconds(undefined)
        return
      }
      if (connectionState === 'stale') {
        setStaleSeconds(elapsed)
      }
    }, 2000)
    return () => clearInterval(timer)
  }, [connectionState, lastMessageAt])

  useEffect(() => {
    const wsUrl = getWsUrl()
    const needsPoll =
      !wsUrl ||
      connectionState === 'disconnected' ||
      connectionState === 'stale' ||
      connectionState === 'reconnecting'
    if (!needsPoll) return

    const timer = setInterval(() => {
      void loadSnapshot()
    }, 5000)
    return () => clearInterval(timer)
  }, [connectionState, loadSnapshot])

  return {
    snapshot,
    connectionState,
    error,
    lastMessageAt,
    staleSeconds,
    refresh: loadSnapshot,
  }
}
