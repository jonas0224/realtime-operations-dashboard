import type { DashboardSnapshot } from '@/lib/realtime-types'

const CACHE_KEY = 'ops-dashboard-snapshot'

export function readSnapshotCache(): DashboardSnapshot | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as DashboardSnapshot
  } catch {
    return null
  }
}

export function writeSnapshotCache(snapshot: DashboardSnapshot) {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(snapshot))
  } catch {
    // Quota or private mode — ignore
  }
}
