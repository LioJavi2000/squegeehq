import { useState, useCallback, useRef, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Navigation, X, UserPlus, Calendar, Plus, Loader2, Crosshair,
} from 'lucide-react'
import { db } from '../db/database'
import { formatDate } from '../utils/dates'
import { PinStatusBadge } from '../components/ui/Badge'
import BottomSheet from '../components/layout/BottomSheet'
import { Textarea } from '../components/ui/Input'
import QuickSaleForm from '../components/map/QuickSaleForm'
import type { MapPin, MapPinStatus } from '../types'

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const STATUS_CONFIG: Record<MapPinStatus, { color: string; label: string; emoji: string; bg: string }> = {
  sold:            { color: '#10b981', label: 'Sold',         emoji: '🟢', bg: 'bg-emerald-500' },
  interested:      { color: '#f59e0b', label: 'Interested',   emoji: '🟡', bg: 'bg-amber-500' },
  'not-home':      { color: '#f97316', label: 'Not Home',     emoji: '🟠', bg: 'bg-orange-500' },
  'not-interested':{ color: '#ef4444', label: 'Not Interested',emoji: '🔴', bg: 'bg-red-500' },
  callback:        { color: '#3b82f6', label: 'Call Back',    emoji: '🔵', bg: 'bg-blue-500' },
}

function createPinIcon(status: MapPinStatus, selected = false) {
  const { color } = STATUS_CONFIG[status]
  const size = selected ? 44 : 36
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${Math.round(size * 1.3)}" viewBox="0 0 36 47">
    <filter id="shadow"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.3"/></filter>
    <path d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 29 18 29S36 31.5 36 18C36 8.06 27.94 0 18 0z"
      fill="${color}" stroke="white" stroke-width="${selected ? 3 : 2}" filter="url(#shadow)"/>
    <circle cx="18" cy="18" r="7" fill="white" opacity="0.95"/>
  </svg>`
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [size, Math.round(size * 1.3)],
    iconAnchor: [size / 2, Math.round(size * 1.3)],
    popupAnchor: [0, -Math.round(size * 1.3)],
  })
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { 'Accept-Language': 'en' } }
    )
    const data = await res.json()
    const a = data.address ?? {}
    const parts = [
      a.house_number && a.road ? `${a.house_number} ${a.road}` : a.road,
      a.city || a.town || a.village || a.suburb,
      a.state,
    ].filter(Boolean)
    return parts.join(', ') || data.display_name?.split(',').slice(0, 2).join(',').trim() || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`
  }
}

interface MapControllerProps {
  onMapClick: (lat: number, lng: number) => void
  mapRef: React.MutableRefObject<L.Map | null>
}

function MapController({ onMapClick, mapRef }: MapControllerProps) {
  const map = useMap()
  useEffect(() => { mapRef.current = map }, [map])
  useMapEvents({ click(e) { onMapClick(e.latlng.lat, e.latlng.lng) } })
  return null
}

export default function SalesMap() {
  const [statusFilter, setStatusFilter] = useState<MapPinStatus | 'all'>('all')
  const [selectedPin, setSelectedPin] = useState<MapPin | null>(null)
  const [showPinDetail, setShowPinDetail] = useState(false)
  const [showNewPin, setShowNewPin] = useState(false)
  const [showQuickSale, setShowQuickSale] = useState(false)
  const [quickSalePin, setQuickSalePin] = useState<MapPin | null>(null)
  const [locating, setLocating] = useState(false)

  // New pin state
  const [newPinCoords, setNewPinCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [newPinAddress, setNewPinAddress] = useState('')
  const [newPinAddressLoading, setNewPinAddressLoading] = useState(false)
  const [newPinStatus, setNewPinStatus] = useState<MapPinStatus>('not-home')
  const [newPinNotes, setNewPinNotes] = useState('')
  const [newPinFollowUpDate, setNewPinFollowUpDate] = useState('')
  const [newPinSaving, setNewPinSaving] = useState(false)

  const mapRef = useRef<L.Map | null>(null)

  const pins = useLiveQuery(() => db.mapPins.toArray()) ?? []
  const services = useLiveQuery(() => db.services.toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const crew = useLiveQuery(() => db.crewMembers.toArray()) ?? []

  const today = new Date()
  const weekStart = new Date(today)
  weekStart.setDate(weekStart.getDate() - weekStart.getDay())

  const todayPins = pins.filter(p => new Date(p.knockedAt).toDateString() === today.toDateString())
  const weekPins = pins.filter(p => new Date(p.knockedAt) >= weekStart)
  const weekSold = weekPins.filter(p => p.status === 'sold').length
  const convRate = weekPins.length > 0 ? Math.round((weekSold / weekPins.length) * 100) : 0

  const pinCounts: Record<string, number> = {}
  pins.forEach(p => { pinCounts[p.status] = (pinCounts[p.status] ?? 0) + 1 })

  const filteredPins = pins.filter(p => statusFilter === 'all' || p.status === statusFilter)

  const handleLocateMe = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        mapRef.current?.setView([coords.latitude, coords.longitude], 17)
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  const handleMapClick = useCallback(async (lat: number, lng: number) => {
    setNewPinCoords({ lat, lng })
    setNewPinStatus('not-home')
    setNewPinNotes('')
    setNewPinFollowUpDate('')
    setNewPinAddress('')
    setNewPinAddressLoading(true)
    setShowNewPin(true)
    const addr = await reverseGeocode(lat, lng)
    setNewPinAddress(addr)
    setNewPinAddressLoading(false)
  }, [])

  const handleSavePin = async () => {
    if (!newPinCoords || newPinSaving) return
    setNewPinSaving(true)
    try {
      const pin: MapPin = {
        lat: newPinCoords.lat,
        lng: newPinCoords.lng,
        address: newPinAddress || `${newPinCoords.lat.toFixed(4)}, ${newPinCoords.lng.toFixed(4)}`,
        status: newPinStatus,
        notes: newPinNotes,
        knockedAt: new Date(),
        followUpDate: newPinFollowUpDate ? new Date(newPinFollowUpDate) : undefined,
      }
      const id = await db.mapPins.add(pin)
      await db.activityLog.add({
        type: 'door-knock',
        description: `Door knock at ${pin.address} — ${STATUS_CONFIG[newPinStatus].label}`,
        relatedId: id as number,
        relatedType: 'mapPin',
        createdAt: new Date(),
      })
      setShowNewPin(false)
      if (newPinStatus === 'sold') {
        setQuickSalePin({ ...pin, id: id as number })
        setShowQuickSale(true)
      }
    } finally {
      setNewPinSaving(false)
    }
  }

  const handlePinClick = (pin: MapPin) => {
    setSelectedPin(pin)
    setShowPinDetail(true)
  }

  const handleUpdateStatus = async (pin: MapPin, status: MapPinStatus) => {
    await db.mapPins.update(pin.id!, { status })
    setSelectedPin(prev => prev ? { ...prev, status } : prev)
    if (status === 'sold' && !pin.convertedToCustomerId) {
      setShowPinDetail(false)
      setQuickSalePin({ ...pin, status })
      setShowQuickSale(true)
    }
  }

  const handleDeletePin = async (pin: MapPin) => {
    await db.mapPins.delete(pin.id!)
    setShowPinDetail(false)
    setSelectedPin(null)
  }

  const handleConvert = (pin: MapPin) => {
    setShowPinDetail(false)
    setQuickSalePin(pin)
    setShowQuickSale(true)
  }

  const callbackPins = pins
    .filter(p => p.status === 'callback' && p.followUpDate)
    .sort((a, b) => new Date(a.followUpDate!).getTime() - new Date(b.followUpDate!).getTime())
    .slice(0, 5)

  return (
    <div className="flex flex-col h-full relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">Sales Map</h1>
          <p className="text-xs text-gray-400">Tap map to log a door knock</p>
        </div>
        <button
          onClick={handleLocateMe}
          disabled={locating}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-600 text-white text-sm font-medium active:scale-95 transition-transform disabled:opacity-70"
        >
          {locating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
          Locate Me
        </button>
      </div>

      {/* Stats strip */}
      <div className="flex items-stretch gap-3 px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 overflow-x-auto flex-shrink-0">
        <div className="flex flex-col items-center min-w-[64px]">
          <span className="text-xl font-bold text-gray-900 dark:text-white">{todayPins.length}</span>
          <span className="text-xs text-gray-500 whitespace-nowrap">Today</span>
        </div>
        <div className="w-px bg-gray-200 dark:bg-gray-700" />
        <div className="flex flex-col items-center min-w-[64px]">
          <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{todayPins.filter(p => p.status === 'sold').length}</span>
          <span className="text-xs text-gray-500 whitespace-nowrap">Sold Today</span>
        </div>
        <div className="w-px bg-gray-200 dark:bg-gray-700" />
        <div className="flex flex-col items-center min-w-[64px]">
          <span className="text-xl font-bold text-brand-600 dark:text-brand-400">{weekSold}</span>
          <span className="text-xs text-gray-500 whitespace-nowrap">Week Sales</span>
        </div>
        <div className="w-px bg-gray-200 dark:bg-gray-700" />
        <div className="flex flex-col items-center min-w-[64px]">
          <span className="text-xl font-bold text-purple-600 dark:text-purple-400">{convRate}%</span>
          <span className="text-xs text-gray-500 whitespace-nowrap">Conv. Rate</span>
        </div>
        <div className="w-px bg-gray-200 dark:bg-gray-700" />
        {(Object.keys(STATUS_CONFIG) as MapPinStatus[]).map(s => (
          <div key={s} className="flex flex-col items-center min-w-[52px]">
            <span className="text-base font-bold text-gray-700 dark:text-gray-300">{pinCounts[s] ?? 0}</span>
            <span className="text-xs text-gray-400 whitespace-nowrap">{STATUS_CONFIG[s].emoji}</span>
          </div>
        ))}
      </div>

      {/* Map area */}
      <div className="flex-1 relative">
        {/* Filter chips floating over map */}
        <div className="absolute top-3 left-3 right-3 z-[1000] flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setStatusFilter('all')}
            className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md transition-all backdrop-blur-sm ${
              statusFilter === 'all'
                ? 'bg-gray-900 text-white'
                : 'bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-300'
            }`}
          >
            All ({pins.length})
          </button>
          {(Object.entries(STATUS_CONFIG) as [MapPinStatus, typeof STATUS_CONFIG[MapPinStatus]][]).map(([s, cfg]) => (
            <button
              key={s}
              onClick={() => setStatusFilter(prev => prev === s ? 'all' : s)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md transition-all backdrop-blur-sm ${
                statusFilter === s
                  ? 'text-white shadow-lg'
                  : 'bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-300'
              }`}
              style={statusFilter === s ? { backgroundColor: cfg.color } : {}}
            >
              {cfg.emoji} {cfg.label} {pinCounts[s] ? `(${pinCounts[s]})` : ''}
            </button>
          ))}
        </div>

        <MapContainer
          center={[38.6912, -121.278]}
          zoom={14}
          style={{ height: '100%', width: '100%' }}
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController onMapClick={handleMapClick} mapRef={mapRef} />
          {filteredPins.map(pin => (
            <Marker
              key={pin.id}
              position={[pin.lat, pin.lng]}
              icon={createPinIcon(pin.status, selectedPin?.id === pin.id)}
              eventHandlers={{ click: () => handlePinClick(pin) }}
            />
          ))}
        </MapContainer>

        {/* Callback follow-ups floating card */}
        {callbackPins.length > 0 && (
          <div className="absolute bottom-4 left-3 right-3 z-[1000] bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-3">
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <Calendar size={11} /> Follow-ups ({callbackPins.length})
            </p>
            <div className="space-y-2">
              {callbackPins.slice(0, 3).map(pin => (
                <button
                  key={pin.id}
                  onClick={() => handlePinClick(pin)}
                  className="w-full flex items-center gap-2 text-left"
                >
                  <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs" style={{ backgroundColor: STATUS_CONFIG[pin.status].color + '22' }}>
                    {STATUS_CONFIG[pin.status].emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-900 dark:text-white truncate">{pin.address}</p>
                  </div>
                  <p className="text-xs text-blue-500 font-medium flex-shrink-0">
                    {pin.followUpDate ? formatDate(new Date(pin.followUpDate)) : ''}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* New Pin Bottom Sheet */}
      <BottomSheet open={showNewPin} onClose={() => setShowNewPin(false)} title="Log Door Knock" snapHeight="tall">
        <div className="space-y-4">
          {/* Address */}
          <div className="flex items-start gap-2 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
            <Navigation size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
            {newPinAddressLoading ? (
              <span className="text-sm text-gray-400 flex items-center gap-1.5">
                <Loader2 size={12} className="animate-spin" /> Detecting address...
              </span>
            ) : (
              <input
                value={newPinAddress}
                onChange={e => setNewPinAddress(e.target.value)}
                className="flex-1 text-sm text-gray-800 dark:text-gray-200 bg-transparent border-none outline-none"
                placeholder="Address..."
              />
            )}
          </div>

          {/* Status picker */}
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">What happened?</p>
            <div className="grid grid-cols-1 gap-2">
              {(Object.entries(STATUS_CONFIG) as [MapPinStatus, typeof STATUS_CONFIG[MapPinStatus]][]).map(([s, cfg]) => (
                <button
                  key={s}
                  onClick={() => setNewPinStatus(s)}
                  className={`flex items-center gap-3 p-3.5 rounded-xl text-sm font-semibold transition-all ${
                    newPinStatus === s
                      ? 'text-white shadow-md scale-[1.01]'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                  }`}
                  style={newPinStatus === s ? { backgroundColor: cfg.color } : {}}
                >
                  <span className="text-xl">{cfg.emoji}</span>
                  {cfg.label}
                  {newPinStatus === s && <span className="ml-auto">✓</span>}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            label="Notes"
            value={newPinNotes}
            onChange={e => setNewPinNotes(e.target.value)}
            placeholder="What was said, any details..."
            rows={2}
          />

          {(newPinStatus === 'interested' || newPinStatus === 'callback') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Follow-up Date</label>
              <input
                type="date"
                value={newPinFollowUpDate}
                onChange={e => setNewPinFollowUpDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-base"
              />
            </div>
          )}

          <button
            onClick={handleSavePin}
            disabled={newPinSaving}
            className={`w-full py-4 rounded-xl font-bold text-base text-white transition-all active:scale-95 disabled:opacity-60 ${
              newPinStatus === 'sold' ? 'bg-emerald-500 shadow-lg shadow-emerald-200' : 'bg-brand-600'
            }`}
          >
            {newPinSaving ? 'Saving...' : newPinStatus === 'sold' ? '🎉 Log Sale!' : 'Log Door Knock'}
          </button>
        </div>
      </BottomSheet>

      {/* Pin Detail Bottom Sheet */}
      {selectedPin && (
        <BottomSheet open={showPinDetail} onClose={() => setShowPinDetail(false)} title={STATUS_CONFIG[selectedPin.status].label} snapHeight="tall">
          <div className="space-y-4">
            {/* Address & date */}
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
              <p className="font-semibold text-gray-900 dark:text-white text-sm">{selectedPin.address}</p>
              <p className="text-xs text-gray-400 mt-1">Knocked {formatDate(new Date(selectedPin.knockedAt))}</p>
            </div>

            {/* Current status badge */}
            <div className="flex items-center gap-2">
              <PinStatusBadge status={selectedPin.status} />
              {selectedPin.convertedToCustomerId && (
                <span className="text-xs text-emerald-600 font-medium">✓ Customer created</span>
              )}
            </div>

            {selectedPin.notes && (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/10 rounded-xl border border-amber-100 dark:border-amber-900/30">
                <p className="text-sm text-gray-700 dark:text-gray-300">{selectedPin.notes}</p>
              </div>
            )}

            {selectedPin.followUpDate && (
              <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                <Calendar size={14} />
                Follow-up: <span className="font-semibold">{formatDate(new Date(selectedPin.followUpDate))}</span>
                {selectedPin.followUpTime && ` at ${selectedPin.followUpTime}`}
              </div>
            )}

            {/* Change status */}
            <div>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Update Status</p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.entries(STATUS_CONFIG) as [MapPinStatus, typeof STATUS_CONFIG[MapPinStatus]][])
                  .filter(([s]) => s !== selectedPin.status)
                  .map(([s, cfg]) => (
                    <button
                      key={s}
                      onClick={() => handleUpdateStatus(selectedPin, s)}
                      className="flex items-center gap-2 p-3 rounded-xl text-sm font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 active:scale-95 transition-transform"
                    >
                      {cfg.emoji} {cfg.label}
                    </button>
                  ))}
              </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              {!selectedPin.convertedToCustomerId && (
                <button
                  onClick={() => handleConvert(selectedPin)}
                  className="flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm active:scale-95 transition-transform"
                >
                  <UserPlus size={15} /> Add Customer
                </button>
              )}
              <button
                onClick={() => handleDeletePin(selectedPin)}
                className="flex items-center justify-center gap-2 py-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 font-semibold text-sm active:scale-95 transition-transform"
              >
                <X size={15} /> Delete Pin
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      {/* Quick Sale Bottom Sheet */}
      <BottomSheet open={showQuickSale} onClose={() => setShowQuickSale(false)} title="🎉 New Customer" snapHeight="full">
        <QuickSaleForm
          pin={quickSalePin}
          services={services}
          crew={crew}
          customers={customers}
          onSave={async (customer, job, pin) => {
            const now = new Date()
            const customerId = await db.customers.add({ ...customer, createdAt: now, updatedAt: now }) as number
            if (pin?.id) {
              await db.mapPins.update(pin.id, { status: 'sold', convertedToCustomerId: customerId })
            }
            await db.jobs.add({ ...job, customerId, createdAt: now, updatedAt: now })
            await db.activityLog.add({
              type: 'customer-converted',
              description: `Door knock → customer: ${customer.name}`,
              relatedId: customerId,
              relatedType: 'customer',
              createdAt: now,
            })
            setShowQuickSale(false)
            setQuickSalePin(null)
          }}
          onCancel={() => setShowQuickSale(false)}
        />
      </BottomSheet>
    </div>
  )
}
