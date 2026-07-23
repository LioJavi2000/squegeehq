import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft, Phone, Mail, MapPin, Edit2, Trash2, Plus,
  Clock, DollarSign, CheckCircle2, RotateCcw, Home,
} from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency, formatAddress, formatDuration } from '../utils/format'
import { formatDate, formatDateTime } from '../utils/dates'
import { CustomerStatusBadge, JobStatusBadge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import CustomerForm from '../components/customers/CustomerForm'
import type { Customer } from '../types'

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)

  const customer = useLiveQuery(() => db.customers.get(Number(id)), [id])
  const jobs = useLiveQuery(() =>
    db.jobs.where('customerId').equals(Number(id)).toArray(), [id]
  ) ?? []
  const invoices = useLiveQuery(() =>
    db.invoices.where('customerId').equals(Number(id)).toArray(), [id]
  ) ?? []

  if (!customer) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400">Customer not found.</p>
      </div>
    )
  }

  const ltv = jobs
    .filter(j => ['paid', 'completed', 'invoiced'].includes(j.status))
    .reduce((sum, j) => sum + j.totalPrice, 0)

  const outstanding = invoices
    .filter(i => i.status === 'unpaid' || i.status === 'overdue')
    .reduce((sum, i) => sum + i.total, 0)

  const sortedJobs = [...jobs].sort((a, b) =>
    new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime()
  )

  const handleUpdate = async (data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>) => {
    await db.customers.update(customer.id!, { ...data, updatedAt: new Date() })
    setShowEdit(false)
  }

  const handleDelete = async () => {
    await db.customers.delete(customer.id!)
    navigate('/customers')
  }

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto">
      {/* Back */}
      <Link to="/customers" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 mb-6 transition-colors">
        <ArrowLeft size={16} /> Back to Customers
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
            <span className="text-xl font-bold text-brand-700 dark:text-brand-300">
              {customer.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
            </span>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{customer.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <CustomerStatusBadge status={customer.status} />
              {customer.type === 'commercial' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">Commercial</span>
              )}
              {customer.recurringPlan && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 flex items-center gap-1">
                  <RotateCcw size={10} /> {customer.recurringPlan}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={<Edit2 size={14} />} onClick={() => setShowEdit(true)}>Edit</Button>
          <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={() => setShowDelete(true)}>Delete</Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Lifetime Value</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatCurrency(ltv)}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Jobs</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{jobs.length}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Outstanding</p>
          <p className={`text-2xl font-bold mt-1 ${outstanding > 0 ? 'text-amber-500' : 'text-gray-400'}`}>
            {formatCurrency(outstanding)}
          </p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400">Customer Since</p>
          <p className="text-sm font-bold text-gray-900 dark:text-white mt-1">{formatDate(new Date(customer.createdAt))}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: contact + property */}
        <div className="space-y-4">
          {/* Contact */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Contact</h3>
            <div className="space-y-3">
              <a href={`tel:${customer.phone}`} className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300 hover:text-brand-600">
                <Phone size={15} className="text-gray-400" />{customer.phone}
              </a>
              {customer.email && (
                <a href={`mailto:${customer.email}`} className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300 hover:text-brand-600">
                  <Mail size={15} className="text-gray-400" />{customer.email}
                </a>
              )}
              <div className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-300">
                <MapPin size={15} className="text-gray-400 mt-0.5 flex-shrink-0" />
                <span>{formatAddress(customer.address)}</span>
              </div>
              {customer.billingAddress && (
                <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                  <p className="text-xs text-gray-400 mb-1">Billing Address</p>
                  <div className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-300">
                    <MapPin size={15} className="text-gray-400 mt-0.5 flex-shrink-0" />
                    <span>{formatAddress(customer.billingAddress)}</span>
                  </div>
                </div>
              )}
              <p className="text-xs text-gray-400 mt-1">Preferred: <span className="capitalize font-medium">{customer.preferredContact}</span></p>
            </div>
          </div>

          {/* Property Details */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Property</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Stories</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{customer.propertyDetails.stories}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Windows (approx)</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{customer.propertyDetails.windowCount || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Screens</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{customer.propertyDetails.hasScreens ? 'Yes' : 'No'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500 dark:text-gray-400">Hard Water</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{customer.propertyDetails.hasHardWater ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
            {customer.propertyDetails.accessNotes && (
              <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
                <p className="text-xs text-gray-400 mb-1">Access Notes</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">{customer.propertyDetails.accessNotes}</p>
              </div>
            )}
          </div>

          {/* Notes */}
          {customer.notes && (
            <div className="bg-amber-50 dark:bg-amber-900/10 rounded-2xl p-5 border border-amber-100 dark:border-amber-900/30">
              <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-2">Notes</h3>
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{customer.notes}</p>
            </div>
          )}
        </div>

        {/* Right column: job history */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h3 className="font-semibold text-gray-900 dark:text-white">Job History</h3>
              <Link to={`/jobs?customerId=${customer.id}`}>
                <Button size="xs" icon={<Plus size={12} />}>New Job</Button>
              </Link>
            </div>
            {sortedJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CheckCircle2 size={32} className="text-gray-300 dark:text-gray-600 mb-2" />
                <p className="text-sm text-gray-400">No jobs yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-700">
                {sortedJobs.map(job => (
                  <div key={job.id} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {formatDate(new Date(job.scheduledDate))}
                          </span>
                          <span className="text-xs text-gray-400">{job.scheduledTime}</span>
                          <JobStatusBadge status={job.status} />
                          {job.isRecurring && (
                            <span className="text-xs text-brand-500 flex items-center gap-0.5">
                              <RotateCcw size={10} />{job.recurringFrequency}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 space-y-0.5">
                          {job.services.map((s, i) => (
                            <p key={i} className="text-xs text-gray-500 dark:text-gray-400">
                              {s.name} — {formatCurrency(s.price)}
                            </p>
                          ))}
                        </div>
                        {job.jobNotes && (
                          <p className="text-xs text-gray-400 mt-1.5 italic">{job.jobNotes}</p>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(job.totalPrice)}</p>
                        {job.estimatedCost && (
                          <p className="text-xs text-gray-400">
                            Margin: {formatCurrency(job.totalPrice - job.estimatedCost)}
                          </p>
                        )}
                        <p className="text-xs text-gray-400">{formatDuration(job.estimatedDuration)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal open={showEdit} onClose={() => setShowEdit(false)} title="Edit Customer" size="lg">
        <CustomerForm initial={customer} onSave={handleUpdate} onCancel={() => setShowEdit(false)} />
      </Modal>

      {/* Delete Confirm */}
      <Modal open={showDelete} onClose={() => setShowDelete(false)} title="Delete Customer" size="sm">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
          Are you sure you want to delete <strong>{customer.name}</strong>? This will not delete associated jobs or invoices.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setShowDelete(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>Delete Customer</Button>
        </div>
      </Modal>
    </div>
  )
}
