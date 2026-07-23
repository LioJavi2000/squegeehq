import { useState } from 'react'
import { Input, Select, Textarea } from '../ui/Input'
import Button from '../ui/Button'
import type { Customer, CustomerStatus, CustomerType, RecurringFrequency } from '../../types'

type CustomerFormData = Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>

interface CustomerFormProps {
  initial?: Partial<Customer>
  onSave: (data: CustomerFormData) => void | Promise<void>
  onCancel: () => void
}

const emptyAddress = { street: '', city: '', state: 'CA', zip: '' }
const emptyProperty = { stories: 1, windowCount: 0, hasScreens: false, hasHardWater: false, accessNotes: '' }

export default function CustomerForm({ initial, onSave, onCancel }: CustomerFormProps) {
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<CustomerFormData>({
    name: initial?.name ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
    address: initial?.address ?? { ...emptyAddress },
    billingAddress: initial?.billingAddress,
    type: initial?.type ?? 'residential',
    status: initial?.status ?? 'lead',
    notes: initial?.notes ?? '',
    propertyDetails: initial?.propertyDetails ?? { ...emptyProperty },
    preferredContact: initial?.preferredContact ?? 'phone',
    recurringPlan: initial?.recurringPlan,
  })
  const [useBillingAddr, setUseBillingAddr] = useState(!!initial?.billingAddress)

  const set = (key: keyof CustomerFormData, value: unknown) =>
    setForm(f => ({ ...f, [key]: value }))

  const setAddr = (key: keyof typeof emptyAddress, value: string) =>
    setForm(f => ({ ...f, address: { ...f.address, [key]: value } }))

  const setBilling = (key: keyof typeof emptyAddress, value: string) =>
    setForm(f => ({ ...f, billingAddress: { ...(f.billingAddress ?? emptyAddress), [key]: value } }))

  const setProp = (key: keyof typeof emptyProperty, value: unknown) =>
    setForm(f => ({ ...f, propertyDetails: { ...f.propertyDetails, [key]: value } }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const data = { ...form, billingAddress: useBillingAddr ? form.billingAddress : undefined }
      await onSave(data)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Info */}
      <div>
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Contact Info</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Full Name *" value={form.name} onChange={e => set('name', e.target.value)} required placeholder="Jane Smith" className="sm:col-span-2" />
          <Input label="Phone *" value={form.phone} onChange={e => set('phone', e.target.value)} required placeholder="(916) 555-0000" type="tel" />
          <Input label="Email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="jane@email.com" type="email" />
        </div>
      </div>

      {/* Type & Status */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Select label="Customer Type" value={form.type} onChange={e => set('type', e.target.value as CustomerType)}>
          <option value="residential">Residential</option>
          <option value="commercial">Commercial</option>
        </Select>
        <Select label="Status" value={form.status} onChange={e => set('status', e.target.value as CustomerStatus)}>
          <option value="lead">Lead</option>
          <option value="active">Active</option>
          <option value="recurring">Recurring</option>
          <option value="inactive">Inactive</option>
          <option value="lost">Lost</option>
        </Select>
        <Select label="Preferred Contact" value={form.preferredContact} onChange={e => set('preferredContact', e.target.value as 'phone' | 'email' | 'text')}>
          <option value="phone">Phone</option>
          <option value="text">Text</option>
          <option value="email">Email</option>
        </Select>
      </div>

      {/* Service Address */}
      <div>
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Service Address</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Street *" value={form.address.street} onChange={e => setAddr('street', e.target.value)} required placeholder="1234 Main St" className="sm:col-span-2" />
          <Input label="City *" value={form.address.city} onChange={e => setAddr('city', e.target.value)} required placeholder="Sacramento" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="State" value={form.address.state} onChange={e => setAddr('state', e.target.value)} placeholder="CA" />
            <Input label="ZIP" value={form.address.zip} onChange={e => setAddr('zip', e.target.value)} placeholder="95610" />
          </div>
        </div>
      </div>

      {/* Billing Address */}
      <div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
          <input type="checkbox" checked={useBillingAddr} onChange={e => setUseBillingAddr(e.target.checked)} className="rounded border-gray-300" />
          Billing address is different from service address
        </label>
        {useBillingAddr && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            <Input label="Billing Street" value={form.billingAddress?.street ?? ''} onChange={e => setBilling('street', e.target.value)} placeholder="PO Box 123 or street" className="sm:col-span-2" />
            <Input label="City" value={form.billingAddress?.city ?? ''} onChange={e => setBilling('city', e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="State" value={form.billingAddress?.state ?? 'CA'} onChange={e => setBilling('state', e.target.value)} />
              <Input label="ZIP" value={form.billingAddress?.zip ?? ''} onChange={e => setBilling('zip', e.target.value)} />
            </div>
          </div>
        )}
      </div>

      {/* Property Details */}
      <div>
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Property Details</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Input label="Stories" type="number" min={1} max={5} value={form.propertyDetails.stories} onChange={e => setProp('stories', Number(e.target.value))} />
          <Input label="Approx Windows" type="number" min={0} value={form.propertyDetails.windowCount} onChange={e => setProp('windowCount', Number(e.target.value))} />
          <div className="flex flex-col gap-2 pt-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Has Screens?</label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.propertyDetails.hasScreens} onChange={e => setProp('hasScreens', e.target.checked)} className="rounded border-gray-300" />
              <span className="text-sm text-gray-600 dark:text-gray-400">Yes</span>
            </label>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Hard Water?</label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.propertyDetails.hasHardWater} onChange={e => setProp('hasHardWater', e.target.checked)} className="rounded border-gray-300" />
              <span className="text-sm text-gray-600 dark:text-gray-400">Yes</span>
            </label>
          </div>
        </div>
        <div className="mt-4">
          <Textarea label="Access / Gate Notes" value={form.propertyDetails.accessNotes} onChange={e => setProp('accessNotes', e.target.value)} placeholder="Gate code, dog, lockbox code, ring doorbell when done..." rows={2} />
        </div>
      </div>

      {/* Recurring plan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select label="Recurring Plan" value={form.recurringPlan ?? ''} onChange={e => set('recurringPlan', e.target.value as RecurringFrequency || undefined)}>
          <option value="">None / One-time</option>
          <option value="weekly">Weekly</option>
          <option value="biweekly">Bi-weekly</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="twice-yearly">Twice a Year</option>
          <option value="annually">Annual</option>
        </Select>
      </div>

      {/* Notes */}
      <Textarea label="Notes" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Special instructions, preferences, referral source..." rows={3} />

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>Save Customer</Button>
      </div>
    </form>
  )
}
