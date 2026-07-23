import { useState, useRef, useCallback } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import listPlugin from '@fullcalendar/list'
import type { EventInput, EventDropArg, EventClickArg } from '@fullcalendar/core'
import {
  Plus, List, Calendar as CalIcon, X,
  Clock, DollarSign, RotateCcw, Star, Share2,
} from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency, formatDuration } from '../utils/format'
import { formatDate } from '../utils/dates'
import { JobStatusBadge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import JobForm from '../components/jobs/JobForm'
import type { Job, JobStatus } from '../types'

const STATUS_COLORS: Record<JobStatus, string> = {
  requested: '#9ca3af',
  scheduled: '#2563eb',
  'in-progress': '#f59e0b',
  completed: '#10b981',
  invoiced: '#8b5cf6',
  paid: '#059669',
  cancelled: '#ef4444',
}

type ViewMode = 'calendar' | 'list'

export default function Jobs() {
  const [searchParams] = useSearchParams()
  const preCustomerId = searchParams.get('customerId')
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    window.innerWidth < 1024 ? 'list' : 'calendar'
  )
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all')
  const [showForm, setShowForm] = useState(false)
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)
  const [showDetail, setShowDetail] = useState(false)
  const calRef = useRef<FullCalendar>(null)

  const jobs = useLiveQuery(() => db.jobs.toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const services = useLiveQuery(() => db.services.toArray()) ?? []
  const crew = useLiveQuery(() => db.crewMembers.toArray()) ?? []

  const customerMap: Record<number, string> = {}
  customers.forEach(c => { if (c.id) customerMap[c.id] = c.name })

  const crewMap: Record<number, string> = {}
  crew.forEach(m => { if (m.id) crewMap[m.id] = m.name })

  const events: EventInput[] = jobs
    .filter(j => j.status !== 'cancelled')
    .map(j => ({
      id: String(j.id),
      title: `${customerMap[j.customerId] || 'Customer'} — ${formatCurrency(j.totalPrice)}`,
      date: new Date(j.scheduledDate).toISOString().split('T')[0],
      backgroundColor: STATUS_COLORS[j.status],
      borderColor: STATUS_COLORS[j.status],
      textColor: '#fff',
      extendedProps: { jobId: j.id },
    }))

  const handleEventClick = useCallback((info: EventClickArg) => {
    const jobId = info.event.extendedProps.jobId as number
    const job = jobs.find(j => j.id === jobId)
    if (job) { setSelectedJob(job); setShowDetail(true) }
  }, [jobs])

  const handleEventDrop = useCallback(async (info: EventDropArg) => {
    const jobId = Number(info.event.extendedProps.jobId)
    const newDate = info.event.start!
    await db.jobs.update(jobId, { scheduledDate: newDate, updatedAt: new Date() })
  }, [])

  const filteredJobs = jobs
    .filter(j => statusFilter === 'all' || j.status === statusFilter)
    .sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime())

  const handleSave = async (data: Omit<Job, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date()
    const id = await db.jobs.add({ ...data, createdAt: now, updatedAt: now })
    await db.activityLog.add({
      type: 'job-scheduled',
      description: `Job scheduled for ${customerMap[data.customerId] || 'customer'} on ${formatDate(new Date(data.scheduledDate))} — ${formatCurrency(data.totalPrice)}`,
      relatedId: id as number,
      relatedType: 'job',
      createdAt: now,
    })
    setShowForm(false)
  }

  const handleUpdateStatus = async (job: Job, status: JobStatus) => {
    const now = new Date()
    const update: Partial<Job> = { status, updatedAt: now }
    if (status === 'completed') update.completedAt = now
    await db.jobs.update(job.id!, update)
    if (status === 'completed') {
      await db.activityLog.add({
        type: 'job-completed',
        description: `Job completed for ${customerMap[job.customerId] || 'customer'} — ${formatCurrency(job.totalPrice)}`,
        relatedId: job.id,
        relatedType: 'job',
        createdAt: now,
      })
    }
    setShowDetail(false)
  }

  const handleClockIn = async (job: Job) => {
    await db.jobs.update(job.id!, { status: 'in-progress', clockedInAt: new Date(), updatedAt: new Date() })
    setSelectedJob(prev => prev ? { ...prev, status: 'in-progress', clockedInAt: new Date() } : prev)
  }

  const handleClockOut = async (job: Job) => {
    const now = new Date()
    await db.jobs.update(job.id!, { clockedOutAt: now, updatedAt: now })
    setSelectedJob(prev => prev ? { ...prev, clockedOutAt: now } : prev)
  }

  const handleSendReview = async (job: Job) => {
    const customer = customers.find(c => c.id === job.customerId)
    const settingsList = await db.settings.toArray()
    const biz = settingsList[0]
    const reviewLink = biz?.googleReviewLink || 'https://g.page/r/PLACEHOLDER/review'
    const text = `Hi ${customer?.name ?? 'there'}! Thanks for choosing ${biz?.name ?? 'us'} today! We'd love a quick Google review — it helps small businesses like ours so much:\n${reviewLink}\n\nThank you! 🙏`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Google Review Request', text })
      } else {
        await navigator.clipboard.writeText(text)
      }
    } catch { /* user cancelled */ }
  }

  const handleCreateInvoice = async (job: Job) => {
    const now = new Date()
    const due = new Date(job.scheduledDate)
    await db.invoices.add({
      jobId: job.id!,
      customerId: job.customerId,
      lineItems: job.services,
      subtotal: job.totalPrice,
      total: job.totalPrice,
      status: 'unpaid',
      dueDate: due,
      createdAt: now,
    })
    await db.jobs.update(job.id!, { status: 'invoiced', updatedAt: now })
    await db.activityLog.add({
      type: 'invoice-created',
      description: `Invoice created for ${customerMap[job.customerId] || 'customer'} — ${formatCurrency(job.totalPrice)}`,
      relatedId: job.id,
      relatedType: 'job',
      createdAt: now,
    })
    setShowDetail(false)
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Jobs & Schedule</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{jobs.length} total jobs</p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
            <button
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${viewMode === 'calendar' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500'}`}
            >
              <CalIcon size={14} /> Calendar
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${viewMode === 'list' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500'}`}
            >
              <List size={14} /> List
            </button>
          </div>
          <Button icon={<Plus size={16} />} onClick={() => setShowForm(true)}>New Job</Button>
        </div>
      </div>

      {/* Status legend (calendar) */}
      {viewMode === 'calendar' && (
        <div className="flex gap-3 flex-wrap mb-4">
          {(Object.entries(STATUS_COLORS) as [JobStatus, string][]).map(([status, color]) => (
            <div key={status} className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
              <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
              <span className="capitalize">{status.replace('-', ' ')}</span>
            </div>
          ))}
        </div>
      )}

      {/* Calendar view */}
      {viewMode === 'calendar' && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <FullCalendar
            ref={calRef}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
            initialView="dayGridMonth"
            headerToolbar={
              window.innerWidth < 768
                ? { left: 'prev,next', center: 'title', right: 'dayGridMonth,listWeek' }
                : { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek' }
            }
            events={events}
            eventClick={handleEventClick}
            editable={true}
            eventDrop={handleEventDrop}
            height="auto"
            eventDisplay="block"
          />
        </div>
      )}

      {/* List view */}
      {viewMode === 'list' && (
        <>
          {/* Status filter */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
            {(['all', 'scheduled', 'in-progress', 'completed', 'invoiced', 'paid', 'cancelled'] as Array<JobStatus | 'all'>).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors capitalize ${
                  statusFilter === s
                    ? 'bg-brand-600 text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                }`}
              >
                {s.replace('-', ' ')}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
            {filteredJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <CalIcon size={36} className="text-gray-300 dark:text-gray-600 mb-2" />
                <p className="text-sm text-gray-400">No jobs found</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredJobs.map(job => (
                  <button
                    key={job.id}
                    onClick={() => { setSelectedJob(job); setShowDetail(true) }}
                    className="w-full text-left flex items-start gap-4 px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                  >
                    <div
                      className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[job.status] }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-gray-900 dark:text-white">
                          {customerMap[job.customerId] || 'Unknown Customer'}
                        </span>
                        <JobStatusBadge status={job.status} />
                        {job.isRecurring && (
                          <span className="text-xs text-brand-500 flex items-center gap-0.5">
                            <RotateCcw size={10} />{job.recurringFrequency}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {formatDate(new Date(job.scheduledDate))} at {job.scheduledTime}
                        {' · '}{formatDuration(job.estimatedDuration)}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5 truncate">
                        {job.services.map(s => s.name).join(', ')}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                      {formatCurrency(job.totalPrice)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Job Detail Modal */}
      {selectedJob && (
        <Modal open={showDetail} onClose={() => setShowDetail(false)} title="Job Details" size="lg">
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <Link
                  to={`/customers/${selectedJob.customerId}`}
                  className="text-lg font-semibold text-brand-600 hover:text-brand-700"
                >
                  {customerMap[selectedJob.customerId]}
                </Link>
                <p className="text-sm text-gray-500 mt-0.5">
                  {formatDate(new Date(selectedJob.scheduledDate))} at {selectedJob.scheduledTime}
                </p>
              </div>
              <JobStatusBadge status={selectedJob.status} />
            </div>

            {/* Services */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Services</p>
              <div className="space-y-1.5">
                {selectedJob.services.map((s, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-gray-700 dark:text-gray-300">{s.name}</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(s.price)}</span>
                  </div>
                ))}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-1.5 mt-1.5 flex justify-between text-sm font-bold">
                  <span>Total</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(selectedJob.totalPrice)}</span>
                </div>
                {selectedJob.estimatedCost && (
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Est. margin</span>
                    <span>{formatCurrency(selectedJob.totalPrice - selectedJob.estimatedCost)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-gray-400">Duration</p>
                <p className="font-medium text-gray-900 dark:text-white">{formatDuration(selectedJob.estimatedDuration)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Crew</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedJob.assignedCrew.map(id => crewMap[id] || `#${id}`).join(', ')}
                </p>
              </div>
            </div>

            {selectedJob.jobNotes && (
              <div className="bg-amber-50 dark:bg-amber-900/10 rounded-xl p-3 text-sm text-gray-700 dark:text-gray-300">
                {selectedJob.jobNotes}
              </div>
            )}

            {/* Time clock */}
            {(selectedJob.status === 'scheduled' || selectedJob.status === 'in-progress') && (
              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 flex items-center gap-3">
                <Clock size={16} className="text-gray-400 flex-shrink-0" />
                <div className="flex-1 text-sm">
                  {!selectedJob.clockedInAt && <span className="text-gray-500">Ready to start?</span>}
                  {selectedJob.clockedInAt && !selectedJob.clockedOutAt && (
                    <span className="text-amber-600 font-medium">On-site — clock running</span>
                  )}
                  {selectedJob.clockedInAt && selectedJob.clockedOutAt && (
                    <span className="text-emerald-600 font-medium">
                      {Math.round((new Date(selectedJob.clockedOutAt).getTime() - new Date(selectedJob.clockedInAt).getTime()) / 60000)}m on-site
                      {' · '}{formatCurrency(Math.round(selectedJob.totalPrice / ((new Date(selectedJob.clockedOutAt).getTime() - new Date(selectedJob.clockedInAt).getTime()) / 3600000)))}/hr
                    </span>
                  )}
                </div>
                {!selectedJob.clockedInAt && (
                  <Button size="xs" variant="primary" onClick={() => handleClockIn(selectedJob)}>Clock In</Button>
                )}
                {selectedJob.clockedInAt && !selectedJob.clockedOutAt && (
                  <Button size="xs" variant="secondary" onClick={() => handleClockOut(selectedJob)}>Clock Out</Button>
                )}
              </div>
            )}

            {/* Status actions */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              {selectedJob.status === 'scheduled' && (
                <Button size="sm" variant="secondary" onClick={() => handleUpdateStatus(selectedJob, 'in-progress')}>
                  Mark In Progress
                </Button>
              )}
              {(selectedJob.status === 'scheduled' || selectedJob.status === 'in-progress') && (
                <Button size="sm" variant="success" onClick={() => handleUpdateStatus(selectedJob, 'completed')}>
                  Mark Completed
                </Button>
              )}
              {selectedJob.status === 'completed' && (
                <Button size="sm" variant="primary" onClick={() => handleCreateInvoice(selectedJob)}>
                  Create Invoice
                </Button>
              )}
              {selectedJob.status === 'completed' && (
                <Button size="sm" variant="success" onClick={() => handleUpdateStatus(selectedJob, 'paid')}>
                  Mark as Paid (Cash)
                </Button>
              )}
              {(selectedJob.status === 'completed' || selectedJob.status === 'paid') && (
                <Button size="sm" icon={<Star size={12} />} onClick={() => handleSendReview(selectedJob)}
                  className="bg-amber-500 hover:bg-amber-600 text-white border-0">
                  Send Review Request
                </Button>
              )}
              {selectedJob.status !== 'cancelled' && selectedJob.status !== 'paid' && (
                <Button size="sm" variant="danger" onClick={() => handleUpdateStatus(selectedJob, 'cancelled')}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* New Job Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="Schedule New Job" size="lg">
        <JobForm
          customers={customers}
          services={services}
          crew={crew}
          preCustomerId={preCustomerId ? Number(preCustomerId) : undefined}
          onSave={handleSave}
          onCancel={() => setShowForm(false)}
        />
      </Modal>
    </div>
  )
}
