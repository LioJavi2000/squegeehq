import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Search, Filter, Users, Phone, Mail, MapPin, ChevronRight } from 'lucide-react'
import { db } from '../db/database'
import { formatAddress, formatCurrency } from '../utils/format'
import { formatDate } from '../utils/dates'
import { CustomerStatusBadge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import CustomerForm from '../components/customers/CustomerForm'
import type { Customer, CustomerStatus } from '../types'

const STATUS_OPTIONS: Array<{ value: CustomerStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All Customers' },
  { value: 'lead', label: 'Leads' },
  { value: 'active', label: 'Active' },
  { value: 'recurring', label: 'Recurring' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'lost', label: 'Lost' },
]

export default function Customers() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | 'all'>('all')
  const [sortBy, setSortBy] = useState<'name' | 'createdAt' | 'ltv'>('name')
  const [showForm, setShowForm] = useState(false)
  const navigate = useNavigate()

  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const jobs = useLiveQuery(() => db.jobs.toArray()) ?? []

  const ltvMap: Record<number, number> = {}
  jobs.forEach(j => {
    if (['paid', 'completed', 'invoiced'].includes(j.status) && j.customerId) {
      ltvMap[j.customerId] = (ltvMap[j.customerId] ?? 0) + j.totalPrice
    }
  })

  const lastJobMap: Record<number, Date> = {}
  jobs.forEach(j => {
    if (j.customerId && j.status !== 'cancelled') {
      const d = new Date(j.scheduledDate)
      if (!lastJobMap[j.customerId] || d > lastJobMap[j.customerId]) {
        lastJobMap[j.customerId] = d
      }
    }
  })

  let filtered = customers.filter(c => {
    const q = search.toLowerCase()
    const matchSearch = !q || c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) || c.email.toLowerCase().includes(q) ||
      c.address.street.toLowerCase().includes(q) || c.address.city.toLowerCase().includes(q)
    const matchStatus = statusFilter === 'all' || c.status === statusFilter
    return matchSearch && matchStatus
  })

  filtered = [...filtered].sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name)
    if (sortBy === 'createdAt') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    if (sortBy === 'ltv') return (ltvMap[b.id!] ?? 0) - (ltvMap[a.id!] ?? 0)
    return 0
  })

  const handleSave = async (data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date()
    const id = await db.customers.add({ ...data, createdAt: now, updatedAt: now })
    await db.activityLog.add({
      type: 'customer-added',
      description: `New customer added: ${data.name}`,
      relatedId: id as number,
      relatedType: 'customer',
      createdAt: now,
    })
    setShowForm(false)
    navigate(`/customers/${id}`)
  }

  const statusCounts: Record<string, number> = {}
  customers.forEach(c => { statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1 })

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Customers</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{customers.length} total customers</p>
        </div>
        <Button icon={<Plus size={16} />} onClick={() => setShowForm(true)}>
          Add Customer
        </Button>
      </div>

      {/* Status filter pills */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {STATUS_OPTIONS.map(opt => (
          <button
            key={opt.value}
            onClick={() => setStatusFilter(opt.value as CustomerStatus | 'all')}
            className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-sm font-medium transition-colors ${
              statusFilter === opt.value
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-brand-300'
            }`}
          >
            {opt.label}
            {opt.value !== 'all' && statusCounts[opt.value] !== undefined && (
              <span className={`ml-1.5 text-xs ${statusFilter === opt.value ? 'text-white/80' : 'text-gray-400'}`}>
                {statusCounts[opt.value]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search + sort */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, phone, address..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="name">Sort: Name</option>
          <option value="createdAt">Sort: Newest</option>
          <option value="ltv">Sort: Lifetime Value</option>
        </select>
      </div>

      {/* Customer list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Users size={40} className="text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-500 dark:text-gray-400 font-medium">No customers found</p>
          <p className="text-sm text-gray-400 mt-1">Try adjusting your search or filters</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {filtered.map((customer, idx) => {
            const ltv = ltvMap[customer.id!] ?? 0
            const lastJob = lastJobMap[customer.id!]
            const jobCount = jobs.filter(j => j.customerId === customer.id).length
            return (
              <Link
                key={customer.id}
                to={`/customers/${customer.id}`}
                className={`flex items-center gap-4 px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${
                  idx > 0 ? 'border-t border-gray-100 dark:border-gray-700/50' : ''
                }`}
              >
                {/* Avatar */}
                <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-semibold text-brand-700 dark:text-brand-300">
                    {customer.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                  </span>
                </div>

                {/* Main info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-gray-900 dark:text-white text-sm">{customer.name}</span>
                    <CustomerStatusBadge status={customer.status} />
                    {customer.type === 'commercial' && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">Commercial</span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-0.5 flex-wrap">
                    <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <MapPin size={11} />{customer.address.city}, {customer.address.state}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Phone size={11} />{customer.phone}
                    </span>
                  </div>
                </div>

                {/* Stats */}
                <div className="hidden sm:flex items-center gap-6 text-right">
                  <div>
                    <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(ltv)}</p>
                    <p className="text-xs text-gray-400">{jobCount} job{jobCount !== 1 ? 's' : ''}</p>
                  </div>
                  {lastJob && (
                    <div>
                      <p className="text-xs font-medium text-gray-600 dark:text-gray-300">Last service</p>
                      <p className="text-xs text-gray-400">{formatDate(lastJob)}</p>
                    </div>
                  )}
                </div>

                <ChevronRight size={16} className="text-gray-400 flex-shrink-0" />
              </Link>
            )
          })}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Add New Customer" size="lg">
        <CustomerForm onSave={handleSave} onCancel={() => setShowForm(false)} />
      </Modal>
    </div>
  )
}
