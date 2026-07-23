import { useState, useCallback, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Plus, Filter, Target, TrendingUp, X, Phone, Calendar,
  UserPlus, ChevronDown, ChevronUp,
} from 'lucide-react'
import { db } from '../db/database'
import { formatDate } from '../utils/dates'
import { PinStatusBadge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { Input, Select, Textarea } from '../components/ui/Input'
import QuickSaleForm from '../components/map/QuickSaleForm'
import type { MapPin, MapPinStatus } from '../types'

// Fix default leaflet marker icons
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const PIN_COLORS: Record<MapPinStatus, string> = {
  sold: '#10b981',
  interested: '#f59e0b',
  'not-home': '#f97316',
  'not-interested': '#ef4444',
  callback: '#3b82f6',
}

const PIN_EMOJIS: Record<MapPinStatus, string> = {
  sold: '🟢',
  interested: '🟡',
  'not-home': '🟠',
  'not-interested': '🔴',
  callback: '🔵',
}

function createPinIcon(status: MapPinStatus) {
  const color = PIN_COLORS[status]
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36">
      <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 22 14 22S28 24.5 28 14C28 6.27 21.73 0 14 0z"
        fill="${color}" stroke="white" stroke-width="2"/>
      <circle cx="14" cy="14" r="5" fill="white" opacity="0.9"/>
    </svg>
  `
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -36],
  })
}

interface ClickHandlerProps {
  onClick: (lat: number, lng: number) => void
}

function MapClickHandler({ onClick }: ClickHandlerProps) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

interface NewPinFormData {
  status: MapPinStatus
  address: string
  notes: string
  followUpDate: string
  followUpTime: string
}

export default function SalesMap() {
  const [statusFilter, setStatusFilter] = useState<MapPinStatus | 'all'>('all')
  const [showNewPin, setShowNewPin] = useState(false)
  const [newPinCoords, setNewPinCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [selectedPin, setSelectedPin] = useState<MapPin | null>(null)
  const [showQuickSale, setShowQuickSale] = useState(false)
  const [quickSalePin, setQuickSalePin] = useState<MapPin | null>(null)
  const [showStats, setShowStats] = useState(true)
  const [newPinForm, setNewPinForm] = useState<NewPinFormData>({
    status: 'not-home',
    address: '',
    notes: '',
    followUpDate: '',
    followUpTime: '',
  })

  const pins = useLiveQuery(() => db.mapPins.toArray()) ?? []
  const services = useLiveQuery(() => db.services.toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const crew = useLiveQuery(() => db.crewMembers.toArray()) ?? []

  const today = new Date('2026-07-11')
  const todayPins = pins.filter(p => {
    const d = new Date(p.knockedAt)
    return d.toDateString() === today.toDateString()
  })
  const todayKnocked = todayPins.length
  const todaySold = todayPins.filter(p => p.status === 'sold').length

  const weekStart = new Date(today)
  weekStart.setDate(weekStart.getDate() - weekStart.getDay())
  const weekPins = pins.filter(p => new Date(p.knockedAt) >= weekStart)
  const weekSold = weekPins.filter(p => p.status === 'sold').length
  const convRate = weekPins.length > 0 ? Math.round((weekSold / weekPins.length) * 100) : 0

  const filteredPins = pins.filter(p =>
    statusFilter === 'all' || p.status === statusFilter
  )

  const handleMapClick = useCallback((lat: number, lng: number) => {
    setNewPinCoords({ lat, lng })
    setNewPinForm({ status: 'not-home', address: '', notes: '', followUpDate: '', followUpTime: '' })
    setShowNewPin(true)
  }, [])

  const handleSavePin = async () => {
    if (!newPinCoords) return
    const pin: MapPin = {
      lat: newPinCoords.lat,
      lng: newPinCoords.lng,
      address: newPinForm.address || `${newPinCoords.lat.toFixed(4)}, ${newPinCoords.lng.toFixed(4)}`,
      status: newPinForm.status,
      notes: newPinForm.notes,
      knockedAt: new Date(),
      followUpDate: newPinForm.followUpDate ? new Date(newPinForm.followUpDate) : undefined,
      followUpTime: newPinForm.followUpTime || undefined,
    }
    const id = await db.mapPins.add(pin)
    await db.activityLog.add({
      type: 'door-knock',
      description: `Door knocked at ${pin.address} — ${pin.status.replace('-', ' ')}`,
      relatedId: id as number,
      relatedType: 'mapPin',
      createdAt: new Date(),
    })
    if (newPinForm.status === 'sold') {
      const savedPin = { ...pin, id: id as number }
      setQuickSalePin(savedPin)
      setShowNewPin(false)
      setShowQuickSale(true)
    } else {
      setShowNewPin(false)
    }
  }

  const handleUpdatePinStatus = async (pin: MapPin, status: MapPinStatus) => {
    await db.mapPins.update(pin.id!, { status, knockedAt: new Date() })
    setSelectedPin(null)
  }

  const handleConvertToCustomer = (pin: MapPin) => {
    setSelectedPin(null)
    setQuickSalePin(pin)
    setShowQuickSale(true)
  }

  const handleDeletePin = async (pin: MapPin) => {
    await db.mapPins.delete(pin.id!)
    setSelectedPin(null)
  }

  const pinCounts: Record<string, number> = {}
  pins.forEach(p => { pinCounts[p.status] = (pinCounts[p.status] ?? 0) + 1 })

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Sales Map</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Click anywhere on the map to log a door knock</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="success"
            icon={<Plus size={14} />}
            onClick={() => {
              const center = { lat: 38.6912, lng: -121.2780 }
              setNewPinCoords(center)
              setNewPinForm(f => ({ ...f, status: 'sold' }))
              setShowNewPin(true)
            }}
          >
            + New Sale
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="px-6 py-3 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setShowStats(!showStats)}
          className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-0 w-full text-left"
        >
          Today's Stats
          {showStats ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
        {showStats && (
          <div className="flex gap-6 mt-2 flex-wrap">
            <div className="text-center">
              <p className="text-xl font-bold text-gray-900 dark:text-white">{todayKnocked}</p>
              <p className="text-xs text-gray-500">Knocked today</p>
            </div>
            <div className="text-center">
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{todaySold}</p>
              <p className="text-xs text-gray-500">Sold today</p>
            </div>
            <div className="text-center">
              <p className="text-xl font-bold text-brand-600 dark:text-brand-400">{weekSold}</p>
              <p className="text-xs text-gray-500">Sales this week</p>
            </div>
            <div className="text-center">
              <p className="text-xl font-bold text-purple-600 dark:text-purple-400">{convRate}%</p>
              <p className="text-xs text-gray-500">Conversion rate</p>
            </div>
            <div className="ml-auto flex gap-1.5 flex-wrap">
              {Object.entries(PIN_EMOJIS).map(([status, emoji]) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(prev => prev === status ? 'all' : status as MapPinStatus)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                    statusFilter === status
                      ? 'bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 font-medium'
                      : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  {emoji} {status.replace('-', ' ')}
                  <span className="text-gray-400 ml-0.5">({pinCounts[status] ?? 0})</span>
                </button>
              ))}
              {statusFilter !== 'all' && (
                <button onClick={() => setStatusFilter('all')} className="p-1 text-gray-400 hover:text-gray-600">
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <MapContainer
          center={[38.6912, -121.2780]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onClick={handleMapClick} />
          {filteredPins.map(pin => (
            <Marker
              key={pin.id}
              position={[pin.lat, pin.lng]}
              icon={createPinIcon(pin.status)}
              eventHandlers={{
                click: () => setSelectedPin(pin),
              }}
            />
          ))}
        </MapContainer>
      </div>

      {/* Pin detail sidebar */}
      {selectedPin && (
        <div className="absolute bottom-0 left-0 right-0 z-[1000] bg-white dark:bg-gray-900 rounded-t-2xl shadow-2xl p-5 border-t border-gray-200 dark:border-gray-800 max-h-72 overflow-y-auto lg:bottom-auto lg:top-1/2 lg:left-auto lg:right-4 lg:-translate-y-1/2 lg:w-80 lg:rounded-2xl lg:border">
          <div className="flex items-start justify-between mb-3">
            <PinStatusBadge status={selectedPin.status} />
            <button onClick={() => setSelectedPin(null)} className="text-gray-400 hover:text-gray-600 p-1">
              <X size={16} />
            </button>
          </div>
          <p className="font-semibold text-sm text-gray-900 dark:text-white mb-1">{selectedPin.address}</p>
          <p className="text-xs text-gray-500 mb-2">Knocked {formatDate(new Date(selectedPin.knockedAt))}</p>
          {selectedPin.notes && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3 bg-gray-50 dark:bg-gray-800 rounded-lg p-2">
              {selectedPin.notes}
            </p>
          )}
          {selectedPin.followUpDate && (
            <div className="flex items-center gap-2 text-xs text-brand-600 dark:text-brand-400 mb-3">
              <Calendar size={12} />
              Follow-up: {formatDate(new Date(selectedPin.followUpDate))}
              {selectedPin.followUpTime && ` at ${selectedPin.followUpTime}`}
            </div>
          )}
          {selectedPin.convertedToCustomerId && (
            <p className="text-xs text-emerald-600 font-medium mb-3">✓ Converted to customer</p>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            {selectedPin.status !== 'sold' && (
              <Button size="xs" variant="success" icon={<UserPlus size={12} />} onClick={() => handleConvertToCustomer(selectedPin)}>
                Convert to Customer
              </Button>
            )}
            {(['sold', 'interested', 'not-home', 'not-interested', 'callback'] as MapPinStatus[]).filter(s => s !== selectedPin.status).map(s => (
              <button
                key={s}
                onClick={() => handleUpdatePinStatus(selectedPin, s)}
                className="px-2 py-1 rounded-lg text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 transition-colors"
              >
                {PIN_EMOJIS[s]} {s.replace('-', ' ')}
              </button>
            ))}
            <button
              onClick={() => handleDeletePin(selectedPin)}
              className="px-2 py-1 rounded-lg text-xs font-medium bg-red-50 dark:bg-red-900/20 text-red-500 hover:bg-red-100"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* New Pin Modal */}
      <Modal open={showNewPin} onClose={() => setShowNewPin(false)} title="Log Door Knock" size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Outcome</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PIN_EMOJIS) as MapPinStatus[]).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNewPinForm(f => ({ ...f, status: s }))}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-colors text-left ${
                    newPinForm.status === s
                      ? 'ring-2 ring-brand-500 bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-300'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                  }`}
                >
                  {PIN_EMOJIS[s]} {s.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Address"
            value={newPinForm.address}
            onChange={e => setNewPinForm(f => ({ ...f, address: e.target.value }))}
            placeholder="123 Oak Street..."
          />

          <Textarea
            label="Notes"
            value={newPinForm.notes}
            onChange={e => setNewPinForm(f => ({ ...f, notes: e.target.value }))}
            placeholder="What happened, what was said..."
            rows={2}
          />

          {(newPinForm.status === 'interested' || newPinForm.status === 'callback') && (
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Follow-up Date"
                type="date"
                value={newPinForm.followUpDate}
                onChange={e => setNewPinForm(f => ({ ...f, followUpDate: e.target.value }))}
              />
              <Input
                label="Follow-up Time"
                type="time"
                value={newPinForm.followUpTime}
                onChange={e => setNewPinForm(f => ({ ...f, followUpTime: e.target.value }))}
              />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowNewPin(false)}>Cancel</Button>
            <Button
              variant={newPinForm.status === 'sold' ? 'success' : 'primary'}
              onClick={handleSavePin}
            >
              {newPinForm.status === 'sold' ? '🎉 Log Sale!' : 'Log Knock'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Quick Sale Modal */}
      <Modal open={showQuickSale} onClose={() => setShowQuickSale(false)} title="🎉 Quick Add — New Customer" size="lg">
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
            const jobId = await db.jobs.add({
              ...job, customerId, createdAt: now, updatedAt: now,
            }) as number
            await db.activityLog.add({
              type: 'customer-converted',
              description: `Door knock converted to customer: ${customer.name}`,
              relatedId: customerId,
              relatedType: 'customer',
              createdAt: now,
            })
            setShowQuickSale(false)
            setQuickSalePin(null)
          }}
          onCancel={() => setShowQuickSale(false)}
        />
      </Modal>
    </div>
  )
}
