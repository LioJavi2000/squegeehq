import { useState } from 'react'
import { Input, Select } from '../ui/Input'
import Button from '../ui/Button'
import { formatCurrency } from '../../utils/format'
import type { Customer, Job, MapPin, Service, CrewMember, RecurringFrequency, ServiceItem } from '../../types'

interface QuickSaleFormProps {
  pin: MapPin | null
  services: Service[]
  crew: CrewMember[]
  customers: Customer[]
  onSave: (customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>, job: Omit<Job, 'id' | 'createdAt' | 'updatedAt'>, pin: MapPin | null) => Promise<void>
  onCancel: () => void
}

const FREQ_OPTIONS: Array<{ value: RecurringFrequency; label: string }> = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'twice-yearly', label: 'Twice a Year' },
  { value: 'annually', label: 'Annual' },
]

export default function QuickSaleForm({ pin, services, crew, onSave, onCancel }: QuickSaleFormProps) {
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [street, setStreet] = useState(pin?.address ?? '')
  const [city, setCity] = useState('Sacramento')
  const [state, setState] = useState('CA')
  const [zip, setZip] = useState('')
  const [selectedServices, setSelectedServices] = useState<ServiceItem[]>([])
  const [schedDate, setSchedDate] = useState(() => {
    const t = new Date('2026-07-11')
    t.setDate(t.getDate() + 1)
    return t.toISOString().split('T')[0]
  })
  const [schedTime, setSchedTime] = useState('9:00 AM')
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurringFreq, setRecurringFreq] = useState<RecurringFrequency>('quarterly')

  const servicesByCategory = services.reduce((acc, s) => {
    if (!acc[s.category]) acc[s.category] = []
    acc[s.category].push(s)
    return acc
  }, {} as Record<string, Service[]>)

  const toggleService = (s: Service) => {
    const existing = selectedServices.find(sel => sel.serviceId === s.id)
    if (existing) {
      setSelectedServices(prev => prev.filter(sel => sel.serviceId !== s.id))
    } else {
      setSelectedServices(prev => [...prev, {
        serviceId: s.id!,
        name: s.name,
        price: s.defaultPrice,
      }])
    }
  }

  const updatePrice = (serviceId: number, price: number) => {
    setSelectedServices(prev => prev.map(s => s.serviceId === serviceId ? { ...s, price } : s))
  }

  const total = selectedServices.reduce((sum, s) => sum + s.price, 0)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !phone || selectedServices.length === 0) return
    setSaving(true)
    try {
      const customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> = {
        name,
        phone,
        email,
        address: { street, city, state, zip },
        type: 'residential',
        status: isRecurring ? 'recurring' : 'active',
        notes: '',
        propertyDetails: { stories: 1, windowCount: 0, hasScreens: false, hasHardWater: false, accessNotes: '' },
        preferredContact: 'phone',
        recurringPlan: isRecurring ? recurringFreq : undefined,
      }
      const jobDate = new Date(schedDate + 'T12:00:00')
      const job: Omit<Job, 'id' | 'createdAt' | 'updatedAt'> = {
        customerId: 0,
        services: selectedServices,
        totalPrice: total,
        scheduledDate: jobDate,
        scheduledTime: schedTime,
        estimatedDuration: 120,
        assignedCrew: crew.length > 0 ? [crew[0].id!] : [],
        jobNotes: pin?.address ? `Sold door-to-door at ${pin.address}` : 'Sold door-to-door',
        status: 'scheduled',
        isRecurring,
        recurringFrequency: isRecurring ? recurringFreq : undefined,
        photos: [],
      }
      await onSave(customer, job, pin)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3 text-sm text-emerald-700 dark:text-emerald-300 font-medium">
        You just closed a sale! Fill in what you know — you can add more details later.
      </div>

      {/* Contact */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Name *"
          value={name}
          onChange={e => setName(e.target.value)}
          required
          placeholder="Jane Smith"
          className="col-span-2"
        />
        <Input
          label="Phone *"
          value={phone}
          onChange={e => setPhone(e.target.value)}
          required
          placeholder="(916) 555-0000"
          type="tel"
        />
        <Input
          label="Email (optional)"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="jane@email.com"
          type="email"
        />
      </div>

      {/* Address */}
      <div>
        <Input
          label="Service Address"
          value={street}
          onChange={e => setStreet(e.target.value)}
          placeholder="123 Oak St"
          className="mb-2"
        />
        <div className="grid grid-cols-3 gap-2">
          <Input value={city} onChange={e => setCity(e.target.value)} placeholder="City" className="col-span-1" />
          <Input value={state} onChange={e => setState(e.target.value)} placeholder="CA" />
          <Input value={zip} onChange={e => setZip(e.target.value)} placeholder="ZIP" />
        </div>
      </div>

      {/* Services */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Services Sold *</label>
        <div className="space-y-3">
          {Object.entries(servicesByCategory).map(([cat, catServices]) => (
            <div key={cat}>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{cat}</p>
              <div className="flex flex-wrap gap-1.5">
                {catServices.filter(s => s.active).map(s => {
                  const selected = selectedServices.some(sel => sel.serviceId === s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleService(s)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-emerald-50'
                      }`}
                    >
                      {s.name}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {selectedServices.length > 0 && (
          <div className="mt-3 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
            {selectedServices.map((s, i) => (
              <div key={s.serviceId} className={`flex items-center gap-3 px-4 py-2.5 ${i > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}`}>
                <span className="flex-1 text-sm text-gray-700 dark:text-gray-300">{s.name}</span>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                  <input
                    type="number"
                    value={s.price}
                    onChange={e => updatePrice(s.serviceId, Number(e.target.value))}
                    className="w-24 pl-6 pr-2 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                </div>
              </div>
            ))}
            <div className="flex justify-between px-4 py-3 bg-emerald-50 dark:bg-emerald-900/20 border-t border-gray-200 dark:border-gray-700">
              <span className="text-sm font-bold text-gray-700 dark:text-gray-300">Total</span>
              <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(total)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Schedule */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="First Job Date"
          type="date"
          value={schedDate}
          onChange={e => setSchedDate(e.target.value)}
        />
        <Select label="Time" value={schedTime} onChange={e => setSchedTime(e.target.value)}>
          {['7:00 AM','8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM'].map(t => (
            <option key={t} value={t}>{t}</option>
          ))}
        </Select>
      </div>

      {/* Recurring */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
          <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} className="rounded border-gray-300" />
          Recurring customer (ongoing service)
        </label>
        {isRecurring && (
          <Select value={recurringFreq} onChange={e => setRecurringFreq(e.target.value as RecurringFrequency)}>
            {FREQ_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        )}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button
          type="submit"
          variant="success"
          loading={saving}
          disabled={!name || !phone || selectedServices.length === 0}
          className="text-base py-3 px-6"
        >
          💾 Save & Schedule
        </Button>
      </div>
    </form>
  )
}
