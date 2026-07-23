import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Input, Select, Textarea } from '../ui/Input'
import Button from '../ui/Button'
import { formatCurrency } from '../../utils/format'
import type { Job, Service, Customer, CrewMember, JobStatus, RecurringFrequency, ServiceItem } from '../../types'

interface JobFormProps {
  customers: Customer[]
  services: Service[]
  crew: CrewMember[]
  preCustomerId?: number
  onSave: (data: Omit<Job, 'id' | 'createdAt' | 'updatedAt'>) => void | Promise<void>
  onCancel: () => void
  initialDate?: string
}

export default function JobForm({ customers, services, crew, preCustomerId, onSave, onCancel, initialDate }: JobFormProps) {
  const [saving, setSaving] = useState(false)
  const [customerId, setCustomerId] = useState<number>(preCustomerId ?? (customers[0]?.id ?? 0))
  const [scheduledDate, setScheduledDate] = useState(initialDate ?? new Date().toISOString().split('T')[0])
  const [scheduledTime, setScheduledTime] = useState('9:00 AM')
  const [estimatedDuration, setEstimatedDuration] = useState(120)
  const [assignedCrew, setAssignedCrew] = useState<number[]>(crew[0]?.id ? [crew[0].id] : [])
  const [jobNotes, setJobNotes] = useState('')
  const [status, setStatus] = useState<JobStatus>('scheduled')
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>('monthly')
  const [selectedServices, setSelectedServices] = useState<ServiceItem[]>([])

  const addService = (service: Service) => {
    if (selectedServices.find(s => s.serviceId === service.id)) return
    setSelectedServices(prev => [...prev, {
      serviceId: service.id!,
      name: service.name,
      price: service.defaultPrice,
      estimatedCost: undefined,
    }])
  }

  const removeService = (serviceId: number) => {
    setSelectedServices(prev => prev.filter(s => s.serviceId !== serviceId))
  }

  const updateServicePrice = (serviceId: number, price: number) => {
    setSelectedServices(prev => prev.map(s => s.serviceId === serviceId ? { ...s, price } : s))
  }

  const updateServiceCost = (serviceId: number, cost: number) => {
    setSelectedServices(prev => prev.map(s => s.serviceId === serviceId ? { ...s, estimatedCost: cost } : s))
  }

  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0)
  const totalCost = selectedServices.reduce((sum, s) => sum + (s.estimatedCost ?? 0), 0)

  const toggleCrew = (id: number) => {
    setAssignedCrew(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customerId || selectedServices.length === 0) return
    setSaving(true)
    try {
      const jobDate = new Date(scheduledDate + 'T12:00:00')
      await onSave({
        customerId,
        services: selectedServices,
        totalPrice,
        estimatedCost: totalCost > 0 ? totalCost : undefined,
        scheduledDate: jobDate,
        scheduledTime,
        estimatedDuration,
        assignedCrew,
        jobNotes,
        status,
        isRecurring,
        recurringFrequency: isRecurring ? recurringFrequency : undefined,
        photos: [],
      })
    } finally {
      setSaving(false)
    }
  }

  const serviceCategories = [...new Set(services.map(s => s.category))]

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Customer */}
      <Select label="Customer *" value={customerId} onChange={e => setCustomerId(Number(e.target.value))} required>
        <option value="">Select customer...</option>
        {customers.map(c => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </Select>

      {/* Date + Time + Duration */}
      <div className="grid grid-cols-3 gap-3">
        <Input label="Date *" type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} required />
        <Select label="Time *" value={scheduledTime} onChange={e => setScheduledTime(e.target.value)}>
          {['6:00 AM','6:30 AM','7:00 AM','7:30 AM','8:00 AM','8:30 AM','9:00 AM','9:30 AM','10:00 AM','10:30 AM','11:00 AM','11:30 AM','12:00 PM','12:30 PM','1:00 PM','1:30 PM','2:00 PM','2:30 PM','3:00 PM','4:00 PM','5:00 PM'].map(t => (
            <option key={t} value={t}>{t}</option>
          ))}
        </Select>
        <Select label="Duration" value={estimatedDuration} onChange={e => setEstimatedDuration(Number(e.target.value))}>
          <option value={30}>30 min</option>
          <option value={60}>1 hr</option>
          <option value={90}>1.5 hr</option>
          <option value={120}>2 hr</option>
          <option value={150}>2.5 hr</option>
          <option value={180}>3 hr</option>
          <option value={240}>4 hr</option>
          <option value={300}>5 hr</option>
          <option value={360}>6 hr</option>
        </Select>
      </div>

      {/* Services */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Services *</label>

        {/* Service picker */}
        <div className="space-y-2 mb-3">
          {serviceCategories.map(cat => {
            const catServices = services.filter(s => s.category === cat && s.active)
            return (
              <div key={cat}>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">{cat}</p>
                <div className="flex flex-wrap gap-1.5">
                  {catServices.map(s => {
                    const selected = selectedServices.some(sel => sel.serviceId === s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => selected ? removeService(s.id!) : addService(s)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                          selected
                            ? 'bg-brand-600 text-white'
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-brand-50 dark:hover:bg-brand-900/20'
                        }`}
                      >
                        {s.name} ({formatCurrency(s.defaultPrice)})
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* Selected services pricing */}
        {selectedServices.length > 0 && (
          <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
            {selectedServices.map((s, idx) => (
              <div key={s.serviceId} className={`flex items-center gap-3 px-4 py-3 ${idx > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}`}>
                <span className="flex-1 text-sm text-gray-700 dark:text-gray-300 truncate">{s.name}</span>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                    <input
                      type="number"
                      value={s.price}
                      onChange={e => updateServicePrice(s.serviceId, Number(e.target.value))}
                      className="w-20 pl-6 pr-2 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                  <button type="button" onClick={() => removeService(s.serviceId)} className="p-1 text-gray-400 hover:text-red-500">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            <div className="flex justify-between items-center px-4 py-3 bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700">
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Total</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(totalPrice)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Crew */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Assigned Crew</label>
        <div className="flex gap-2 flex-wrap">
          {crew.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => toggleCrew(m.id!)}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-colors ${
                assignedCrew.includes(m.id!)
                  ? 'bg-brand-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>
      </div>

      {/* Status */}
      <Select label="Job Status" value={status} onChange={e => setStatus(e.target.value as JobStatus)}>
        <option value="requested">Requested</option>
        <option value="scheduled">Scheduled</option>
        <option value="in-progress">In Progress</option>
        <option value="completed">Completed</option>
      </Select>

      {/* Recurring */}
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
          <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} className="rounded border-gray-300" />
          This is a recurring job
        </label>
        {isRecurring && (
          <Select label="Repeat" value={recurringFrequency} onChange={e => setRecurringFrequency(e.target.value as RecurringFrequency)}>
            <option value="weekly">Weekly</option>
            <option value="biweekly">Bi-weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="twice-yearly">Twice a Year</option>
            <option value="annually">Annual</option>
          </Select>
        )}
      </div>

      <Textarea label="Job Notes" value={jobNotes} onChange={e => setJobNotes(e.target.value)} placeholder="Special instructions, access notes, what needs to be done..." />

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving} disabled={selectedServices.length === 0}>
          Schedule Job
        </Button>
      </div>
    </form>
  )
}
