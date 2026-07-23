import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Navigation, Clock, DollarSign, CheckCircle2, ChevronRight, Loader2, Crosshair } from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency } from '../utils/format'
import { formatDate } from '../utils/dates'
import { JobStatusBadge } from '../components/ui/Badge'
import type { Job, Customer } from '../types'

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

function createStopIcon(num: number, done: boolean) {
  const fill = done ? '#10b981' : '#2563eb'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">
    <path d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 26 18 26S36 31.5 36 18C36 8.06 27.94 0 18 0z"
      fill="${fill}" stroke="white" stroke-width="2"/>
    <text x="18" y="23" text-anchor="middle" fill="white" font-size="${num > 9 ? 11 : 13}" font-weight="700" font-family="sans-serif">${done ? '✓' : num}</text>
  </svg>`
  return L.divIcon({ html: svg, className: '', iconSize: [36, 44], iconAnchor: [18, 44], popupAnchor: [0, -44] })
}

function createMyIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" fill="#ef4444" stroke="white" stroke-width="2.5"/>
    <circle cx="12" cy="12" r="4" fill="white"/>
  </svg>`
  return L.divIcon({ html: svg, className: '', iconSize: [24, 24], iconAnchor: [12, 12] })
}

async function geocodeAddress(address: string): Promise<[number, number] | null> {
  const key = `geo:${address}`
  const cached = localStorage.getItem(key)
  if (cached) {
    try { return JSON.parse(cached) } catch { /* ignore */ }
  }
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`,
      { headers: { 'Accept-Language': 'en' } }
    )
    const data = await res.json()
    if (!data.length) return null
    const coords: [number, number] = [parseFloat(data[0].lat), parseFloat(data[0].lon)]
    localStorage.setItem(key, JSON.stringify(coords))
    return coords
  } catch {
    return null
  }
}

interface StopData {
  job: Job
  customer: Customer | undefined
  coords: [number, number] | null
  loading: boolean
}

function MapFitter({ coords }: { coords: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [40, 40] })
    } else if (coords.length === 1) {
      map.setView(coords[0], 15)
    }
  }, [coords.join(',')])
  return null
}

export default function RouteMap() {
  const today = new Date()
  const [stops, setStops] = useState<StopData[]>([])
  const [myLocation, setMyLocation] = useState<[number, number] | null>(null)
  const [locating, setLocating] = useState(false)
  const [activeStop, setActiveStop] = useState<number | null>(null)
  const geocodingRef = useRef(false)

  const jobs = useLiveQuery(() => db.jobs.toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []

  const customerMap: Record<number, Customer> = {}
  customers.forEach(c => { if (c.id) customerMap[c.id] = c })

  const todayJobs = jobs
    .filter(j => {
      const d = new Date(j.scheduledDate)
      return d.toDateString() === today.toDateString() && j.status !== 'cancelled'
    })
    .sort((a, b) => (a.scheduledTime ?? '').localeCompare(b.scheduledTime ?? ''))

  // Wait until BOTH jobs and customers are loaded before geocoding
  useEffect(() => {
    if (!todayJobs.length || !customers.length || geocodingRef.current) return
    geocodingRef.current = true

    // Build map inside effect so we're guaranteed to have the data
    const localMap: Record<number, Customer> = {}
    customers.forEach(c => { if (c.id) localMap[c.id] = c })

    const initial: StopData[] = todayJobs.map(job => ({
      job,
      customer: localMap[job.customerId],
      coords: null,
      loading: true,
    }))
    setStops(initial)

    const geocodeAll = async () => {
      for (let i = 0; i < todayJobs.length; i++) {
        const job = todayJobs[i]
        const customer = localMap[job.customerId]
        let coords: [number, number] | null = null
        if (customer?.address?.street) {
          const addr = [
            customer.address.street,
            customer.address.city,
            customer.address.state,
            customer.address.zip,
          ].filter(Boolean).join(', ')
          coords = await geocodeAddress(addr)
        }
        setStops(prev => prev.map((s, idx) =>
          idx === i ? { ...s, coords, loading: false } : s
        ))
        if (i < todayJobs.length - 1) {
          await new Promise(r => setTimeout(r, 1100))
        }
      }
    }
    geocodeAll()
  }, [todayJobs.length, customers.length])

  const handleLocateMe = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setMyLocation([coords.latitude, coords.longitude])
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  const handleClockIn = async (job: Job) => {
    await db.jobs.update(job.id!, { status: 'in-progress', clockedInAt: new Date(), updatedAt: new Date() })
  }

  const handleClockOut = async (job: Job) => {
    await db.jobs.update(job.id!, { clockedOutAt: new Date(), updatedAt: new Date() })
  }

  const handleComplete = async (job: Job) => {
    const now = new Date()
    await db.jobs.update(job.id!, {
      status: 'completed',
      completedAt: now,
      clockedOutAt: job.clockedOutAt ?? now,
      updatedAt: now,
    })
  }

  const validCoords = stops.map(s => s.coords).filter(Boolean) as [number, number][]
  const totalRevenue = todayJobs.reduce((s, j) => s + j.totalPrice, 0)
  const completedToday = todayJobs.filter(j => ['completed', 'paid', 'invoiced'].includes(j.status)).length

  if (!todayJobs.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <Navigation size={48} className="text-gray-300 dark:text-gray-600 mb-3" />
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1">No Jobs Today</h2>
        <p className="text-sm text-gray-400 mb-4">Schedule jobs to see your daily route</p>
        <Link to="/jobs" className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold">
          Go to Jobs
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">Today's Route</h1>
          <p className="text-xs text-gray-400">{formatDate(today)} · {completedToday}/{todayJobs.length} done · {formatCurrency(totalRevenue)}</p>
        </div>
        <button
          onClick={handleLocateMe}
          disabled={locating}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-600 text-white text-sm font-medium active:scale-95 transition-transform"
        >
          {locating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
          Locate Me
        </button>
      </div>

      {/* Map — takes up half the screen */}
      <div className="h-[45vh] flex-shrink-0 relative">
        <MapContainer
          center={[38.6912, -121.278]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {validCoords.length > 0 && <MapFitter coords={validCoords} />}

          {/* Route line */}
          {validCoords.length > 1 && (
            <Polyline
              positions={validCoords}
              color="#2563eb"
              weight={3}
              opacity={0.7}
              dashArray="8 6"
            />
          )}

          {/* Stop markers */}
          {stops.map((s, i) => s.coords && (
            <Marker
              key={s.job.id}
              position={s.coords}
              icon={createStopIcon(i + 1, ['completed', 'paid', 'invoiced'].includes(s.job.status))}
              eventHandlers={{ click: () => setActiveStop(i) }}
            />
          ))}

          {/* My location */}
          {myLocation && (
            <Marker position={myLocation} icon={createMyIcon()} />
          )}
        </MapContainer>
      </div>

      {/* Stop list — scrollable */}
      <div className="flex-1 overflow-y-auto">
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {stops.map((s, i) => {
            const isDone = ['completed', 'paid', 'invoiced'].includes(s.job.status)
            const isActive = activeStop === i
            const isClockedIn = s.job.clockedInAt && !s.job.clockedOutAt
            const elapsed = s.job.clockedInAt && s.job.clockedOutAt
              ? Math.round((new Date(s.job.clockedOutAt).getTime() - new Date(s.job.clockedInAt).getTime()) / 60000)
              : null

            return (
              <div
                key={s.job.id}
                className={`p-4 transition-colors ${isActive ? 'bg-brand-50 dark:bg-brand-900/10' : ''}`}
                onClick={() => setActiveStop(isActive ? null : i)}
              >
                <div className="flex items-start gap-3">
                  {/* Stop number */}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5 ${
                    isDone ? 'bg-emerald-100 dark:bg-emerald-900/20 text-emerald-600' : 'bg-brand-100 dark:bg-brand-900/20 text-brand-700'
                  }`}>
                    {isDone ? <CheckCircle2 size={16} className="text-emerald-600" /> : i + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`font-semibold text-sm ${isDone ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                        {s.customer?.name ?? 'Customer'}
                      </p>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                        {formatCurrency(s.job.totalPrice)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-0.5">
                      <Clock size={11} className="text-gray-400 flex-shrink-0" />
                      <span className="text-xs text-gray-500">{s.job.scheduledTime}</span>
                      {s.loading && <Loader2 size={11} className="animate-spin text-gray-400" />}
                      {!s.loading && !s.coords && <span className="text-xs text-amber-500">Address not found</span>}
                    </div>

                    {s.customer?.address && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">
                        {s.customer.address.street}, {s.customer.address.city}
                      </p>
                    )}

                    {elapsed !== null && (
                      <p className="text-xs text-emerald-600 mt-1 font-medium">
                        ⏱ {elapsed}m on-site · {formatCurrency(Math.round(s.job.totalPrice / (elapsed / 60)))}/hr
                      </p>
                    )}

                    {isClockedIn && <ClockRunning clockedInAt={new Date(s.job.clockedInAt!)} />}

                    <div className="flex items-center gap-2 mt-1.5">
                      <JobStatusBadge status={s.job.status} />
                      {s.coords && (
                        <a
                          href={`https://maps.apple.com/?daddr=${s.coords[0]},${s.coords[1]}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-brand-600 font-medium"
                          onClick={e => e.stopPropagation()}
                        >
                          Directions →
                        </a>
                      )}
                    </div>
                  </div>

                  <ChevronRight size={16} className={`text-gray-300 flex-shrink-0 mt-1 transition-transform ${isActive ? 'rotate-90' : ''}`} />
                </div>

                {/* Expanded actions */}
                {isActive && !isDone && (
                  <div className="mt-3 ml-11 flex gap-2 flex-wrap">
                    {!s.job.clockedInAt && (
                      <button
                        onClick={e => { e.stopPropagation(); handleClockIn(s.job) }}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold active:scale-95 transition-transform"
                      >
                        <Clock size={14} /> Clock In
                      </button>
                    )}
                    {isClockedIn && (
                      <button
                        onClick={e => { e.stopPropagation(); handleClockOut(s.job) }}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-semibold active:scale-95 transition-transform"
                      >
                        <Clock size={14} /> Clock Out
                      </button>
                    )}
                    {(s.job.status === 'in-progress' || s.job.clockedInAt) && (
                      <button
                        onClick={e => { e.stopPropagation(); handleComplete(s.job) }}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold active:scale-95 transition-transform"
                      >
                        <CheckCircle2 size={14} /> Done
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function ClockRunning({ clockedInAt }: { clockedInAt: Date }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const update = () => setElapsed(Math.floor((Date.now() - clockedInAt.getTime()) / 1000))
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [clockedInAt.getTime()])
  const m = Math.floor(elapsed / 60)
  const s = elapsed % 60
  return (
    <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mt-1 animate-pulse">
      ⏱ {m}:{String(s).padStart(2, '0')} on-site
    </p>
  )
}
