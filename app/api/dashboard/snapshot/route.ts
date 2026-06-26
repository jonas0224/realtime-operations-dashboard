import { NextResponse } from 'next/server'
import { buildSnapshot } from '@/lib/dashboard-data'

export async function GET() {
  const snapshot = await buildSnapshot()
  return NextResponse.json(snapshot, {
    headers: {
      ETag: `"${snapshot.version}"`,
      'Cache-Control': 'no-store',
    },
  })
}
