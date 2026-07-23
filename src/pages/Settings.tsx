import { useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2, Edit2, Save, Building2, Users, Wrench, RefreshCw } from 'lucide-react'
import { db } from '../db/database'
import { Input, Select, Textarea } from '../components/ui/Input'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import type { BusinessSettings, CrewMember, Service } from '../types'

export default function Settings() {
  const [activeTab, setActiveTab] = useState<'business' | 'services' | 'crew'>('business')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const settings = useLiveQuery(() => db.settings.toArray()) ?? []
  const services = useLiveQuery(() => db.services.toArray()) ?? []
  const crew = useLiveQuery(() => db.crewMembers.toArray()) ?? []

  const currentSettings = settings[0]

  const [bizForm, setBizForm] = useState<Omit<BusinessSettings, 'id'>>({
    name: '',
    phone: '',
    email: '',
    address: { street: '', city: '', state: 'CA', zip: '' },
    serviceArea: '',
    monthlyGoal: 0,
    venmoPhone: '7149288722',
    zellePhone: '7149288722',
    googleReviewLink: '',
  })

  useEffect(() => {
    if (currentSettings) {
      setBizForm({
        name: currentSettings.name,
        phone: currentSettings.phone,
        email: currentSettings.email,
        address: { ...currentSettings.address },
        serviceArea: currentSettings.serviceArea,
        monthlyGoal: currentSettings.monthlyGoal ?? 0,
        venmoPhone: currentSettings.venmoPhone ?? '7149288722',
        zellePhone: currentSettings.zellePhone ?? '7149288722',
        googleReviewLink: currentSettings.googleReviewLink ?? '',
      })
    }
  }, [currentSettings?.id])

  const saveBusiness = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (currentSettings?.id) {
        await db.settings.update(currentSettings.id, bizForm)
      } else {
        await db.settings.add(bizForm)
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  // Services
  const [showServiceForm, setShowServiceForm] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [serviceForm, setServiceForm] = useState<Omit<Service, 'id'>>({
    name: '', description: '', defaultPrice: 0, category: 'Windows', active: true,
  })

  const openNewService = () => {
    setEditingService(null)
    setServiceForm({ name: '', description: '', defaultPrice: 0, category: 'Windows', active: true })
    setShowServiceForm(true)
  }

  const openEditService = (s: Service) => {
    setEditingService(s)
    setServiceForm({ name: s.name, description: s.description, defaultPrice: s.defaultPrice, category: s.category, active: s.active })
    setShowServiceForm(true)
  }

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault()
    if (editingService?.id) {
      await db.services.update(editingService.id, serviceForm)
    } else {
      await db.services.add(serviceForm)
    }
    setShowServiceForm(false)
  }

  const deleteService = async (id: number) => {
    await db.services.delete(id)
  }

  const toggleServiceActive = async (s: Service) => {
    await db.services.update(s.id!, { active: !s.active })
  }

  // Crew
  const [showCrewForm, setShowCrewForm] = useState(false)
  const [editingCrew, setEditingCrew] = useState<CrewMember | null>(null)
  const [crewForm, setCrewForm] = useState<Omit<CrewMember, 'id'>>({
    name: '', phone: '', email: '', role: 'Technician', active: true,
  })

  const openNewCrew = () => {
    setEditingCrew(null)
    setCrewForm({ name: '', phone: '', email: '', role: 'Technician', active: true })
    setShowCrewForm(true)
  }

  const openEditCrew = (m: CrewMember) => {
    setEditingCrew(m)
    setCrewForm({ name: m.name, phone: m.phone, email: m.email, role: m.role, active: m.active })
    setShowCrewForm(true)
  }

  const saveCrew = async (e: React.FormEvent) => {
    e.preventDefault()
    if (editingCrew?.id) {
      await db.crewMembers.update(editingCrew.id, crewForm)
    } else {
      await db.crewMembers.add(crewForm)
    }
    setShowCrewForm(false)
  }

  const deleteCrew = async (id: number) => {
    await db.crewMembers.delete(id)
  }

  const serviceCategories = ['Windows', 'Screens', 'Gutters', 'Pressure Washing', 'Specialty']
  const servicesByCategory = serviceCategories.reduce((acc, cat) => {
    const catServices = services.filter(s => s.category === cat)
    if (catServices.length > 0) acc[cat] = catServices
    return acc
  }, {} as Record<string, Service[]>)

  const handleResetData = async () => {
    if (!window.confirm('This will delete ALL data and reload the demo data. Are you sure?')) return
    await db.customers.clear()
    await db.jobs.clear()
    await db.invoices.clear()
    await db.mapPins.clear()
    await db.activityLog.clear()
    await db.settings.clear()
    await db.crewMembers.clear()
    await db.services.clear()
    window.location.reload()
  }

  const tabs = [
    { key: 'business' as const, label: 'Business', icon: Building2 },
    { key: 'services' as const, label: 'Services', icon: Wrench },
    { key: 'crew' as const, label: 'Crew', icon: Users },
  ]

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Settings</h1>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl mb-6 w-fit">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === key
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* Business Info */}
      {activeTab === 'business' && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-5">Business Information</h2>
          <form onSubmit={saveBusiness} className="space-y-4">
            <Input
              label="Business Name"
              value={bizForm.name}
              onChange={e => setBizForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Crystal Clear Window Washing"
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Phone"
                value={bizForm.phone}
                onChange={e => setBizForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="(916) 555-0192"
              />
              <Input
                label="Email"
                value={bizForm.email}
                onChange={e => setBizForm(f => ({ ...f, email: e.target.value }))}
                placeholder="info@yourcompany.com"
              />
            </div>
            <div className="grid grid-cols-1 gap-3">
              <Input
                label="Street Address"
                value={bizForm.address.street}
                onChange={e => setBizForm(f => ({ ...f, address: { ...f.address, street: e.target.value } }))}
              />
              <div className="grid grid-cols-3 gap-3">
                <Input
                  label="City"
                  value={bizForm.address.city}
                  onChange={e => setBizForm(f => ({ ...f, address: { ...f.address, city: e.target.value } }))}
                />
                <Input
                  label="State"
                  value={bizForm.address.state}
                  onChange={e => setBizForm(f => ({ ...f, address: { ...f.address, state: e.target.value } }))}
                />
                <Input
                  label="ZIP"
                  value={bizForm.address.zip}
                  onChange={e => setBizForm(f => ({ ...f, address: { ...f.address, zip: e.target.value } }))}
                />
              </div>
            </div>
            <Input
              label="Service Area Description"
              value={bizForm.serviceArea}
              onChange={e => setBizForm(f => ({ ...f, serviceArea: e.target.value }))}
              placeholder="Sacramento Metro Area, CA"
            />
            <Input
              label="Monthly Revenue Goal ($)"
              type="number"
              min={0}
              value={bizForm.monthlyGoal ?? 0}
              onChange={e => setBizForm(f => ({ ...f, monthlyGoal: Number(e.target.value) }))}
              placeholder="e.g. 5000"
            />
            <div className="border-t border-gray-100 dark:border-gray-700 pt-5 mt-2">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Payment & Reviews</h3>
              <div className="space-y-3">
                <Input
                  label="Venmo Phone / Handle"
                  value={bizForm.venmoPhone ?? ''}
                  onChange={e => setBizForm(f => ({ ...f, venmoPhone: e.target.value }))}
                  placeholder="7149288722"
                />
                <Input
                  label="Zelle Phone Number"
                  value={bizForm.zellePhone ?? ''}
                  onChange={e => setBizForm(f => ({ ...f, zellePhone: e.target.value }))}
                  placeholder="7149288722"
                />
                <Input
                  label="Google Review Link"
                  value={bizForm.googleReviewLink ?? ''}
                  onChange={e => setBizForm(f => ({ ...f, googleReviewLink: e.target.value }))}
                  placeholder="https://g.page/r/YOUR_ID/review"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" loading={saving} icon={<Save size={14} />}>Save Changes</Button>
              {saved && <span className="text-sm text-emerald-600 font-medium">✓ Saved!</span>}
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-red-600 mb-2">Danger Zone</h3>
            <p className="text-sm text-gray-500 mb-3">Reset all data and reload demo data. This cannot be undone.</p>
            <Button variant="danger" size="sm" icon={<RefreshCw size={13} />} onClick={handleResetData}>
              Reset to Demo Data
            </Button>
          </div>
        </div>
      )}

      {/* Services */}
      {activeTab === 'services' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">{services.length} services in catalog</p>
            <Button size="sm" icon={<Plus size={14} />} onClick={openNewService}>Add Service</Button>
          </div>

          <div className="space-y-4">
            {Object.entries(servicesByCategory).map(([cat, catServices]) => (
              <div key={cat} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
                <div className="px-5 py-3 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">{cat}</h3>
                </div>
                {catServices.map((s, i) => (
                  <div key={s.id} className={`flex items-center gap-4 px-5 py-3.5 ${i > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}`}>
                    <div className="flex-1">
                      <p className={`text-sm font-medium ${s.active ? 'text-gray-900 dark:text-white' : 'text-gray-400 line-through'}`}>{s.name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{s.description}</p>
                    </div>
                    <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">${s.defaultPrice}</span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => toggleServiceActive(s)}
                        className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
                          s.active
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
                            : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        {s.active ? 'Active' : 'Inactive'}
                      </button>
                      <button onClick={() => openEditService(s)} className="p-1.5 text-gray-400 hover:text-brand-600 rounded-lg hover:bg-brand-50 dark:hover:bg-brand-900/20">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={() => deleteService(s.id!)} className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <Modal open={showServiceForm} onClose={() => setShowServiceForm(false)} title={editingService ? 'Edit Service' : 'Add Service'} size="sm">
            <form onSubmit={saveService} className="space-y-4">
              <Input label="Service Name *" value={serviceForm.name} onChange={e => setServiceForm(f => ({ ...f, name: e.target.value }))} required />
              <Input label="Description" value={serviceForm.description} onChange={e => setServiceForm(f => ({ ...f, description: e.target.value }))} />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Default Price ($)" type="number" min={0} value={serviceForm.defaultPrice} onChange={e => setServiceForm(f => ({ ...f, defaultPrice: Number(e.target.value) }))} />
                <Select label="Category" value={serviceForm.category} onChange={e => setServiceForm(f => ({ ...f, category: e.target.value }))}>
                  {serviceCategories.map(c => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                <input type="checkbox" checked={serviceForm.active} onChange={e => setServiceForm(f => ({ ...f, active: e.target.checked }))} className="rounded" />
                Active (shows in job form)
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowServiceForm(false)}>Cancel</Button>
                <Button type="submit">Save Service</Button>
              </div>
            </form>
          </Modal>
        </div>
      )}

      {/* Crew */}
      {activeTab === 'crew' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">{crew.length} crew members</p>
            <Button size="sm" icon={<Plus size={14} />} onClick={openNewCrew}>Add Crew Member</Button>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
            {crew.length === 0 ? (
              <div className="py-12 text-center text-gray-400">No crew members yet</div>
            ) : (
              crew.map((m, i) => (
                <div key={m.id} className={`flex items-center gap-4 px-5 py-4 ${i > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}`}>
                  <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-brand-700 dark:text-brand-300">
                      {m.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{m.name}</p>
                    <p className="text-xs text-gray-500">{m.role} · {m.phone}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${m.active ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-gray-100 text-gray-500'}`}>
                    {m.active ? 'Active' : 'Inactive'}
                  </span>
                  <div className="flex gap-1">
                    <button onClick={() => openEditCrew(m)} className="p-1.5 text-gray-400 hover:text-brand-600 rounded-lg hover:bg-brand-50 dark:hover:bg-brand-900/20">
                      <Edit2 size={13} />
                    </button>
                    <button onClick={() => deleteCrew(m.id!)} className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <Modal open={showCrewForm} onClose={() => setShowCrewForm(false)} title={editingCrew ? 'Edit Crew Member' : 'Add Crew Member'} size="sm">
            <form onSubmit={saveCrew} className="space-y-4">
              <Input label="Full Name *" value={crewForm.name} onChange={e => setCrewForm(f => ({ ...f, name: e.target.value }))} required />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Phone" value={crewForm.phone} onChange={e => setCrewForm(f => ({ ...f, phone: e.target.value }))} />
                <Input label="Email" value={crewForm.email} onChange={e => setCrewForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <Select label="Role" value={crewForm.role} onChange={e => setCrewForm(f => ({ ...f, role: e.target.value }))}>
                <option>Owner / Lead Technician</option>
                <option>Technician</option>
                <option>Helper</option>
                <option>Subcontractor</option>
              </Select>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                <input type="checkbox" checked={crewForm.active} onChange={e => setCrewForm(f => ({ ...f, active: e.target.checked }))} className="rounded" />
                Active
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowCrewForm(false)}>Cancel</Button>
                <Button type="submit">Save</Button>
              </div>
            </form>
          </Modal>
        </div>
      )}
    </div>
  )
}
