import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import {
  Calendar, AlertCircle, TrendingUp, Clock, CheckCircle2,
  ArrowRight, Activity, Zap, DollarSign, Users, Map, Plus,
} from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency } from '../utils/format'
import { formatDate, getLast12Months, getLast12Weeks, isInRange, getWeekRange, getMonthRange, getYearRange } from '../utils/dates'
import { JobStatusBadge } from '../components/ui/Badge'
import type { ActivityLog } from '../types'

type ChartPeriod = 'weekly' | 'monthly'

function useCountUp(target: number, duration = 700) {
  const [count, setCount] = useState(0)
  const frameRef = useRef<number>()
  useEffect(() => {
    if (target === 0) { setCount(0); return }
    const start = Date.now()
    const step = () => {
      const elapsed = Date.now() - start
      const progress = Math.min(elapsed / duration, 1)
      const ease = 1 - Math.pow(1 - progress, 3)
      setCount(Math.floor(ease * target))
      if (progress < 1) frameRef.current = requestAnimationFrame(step)
    }
    frameRef.current = requestAnimationFrame(step)
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [target, duration])
  return count
}

const activityIcons: Record<string, React.ElementType> = {
  'customer-added': Users,
  'job-completed': CheckCircle2,
  'job-scheduled': Calendar,
  'invoice-paid': DollarSign,
  'door-knock': Zap,
  'customer-converted': TrendingUp,
  'invoice-created': AlertCircle,
}

export default function Dashboard() {
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('monthly')
  const today = new Date()

  const jobs = useLiveQuery(() => db.jobs.toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const invoices = useLiveQuery(() => db.invoices.toArray()) ?? []
  const activityLog = useLiveQuery(() =>
    db.activityLog.orderBy('createdAt').reverse().limit(8).toArray()
  ) ?? []

  const { start: weekStart, end: weekEnd } = getWeekRange(today)
  const { start: monthStart, end: monthEnd } = getMonthRange(today)
  const { start: yearStart, end: yearEnd } = getYearRange(today)

  const paidJobs = jobs.filter(j => ['paid', 'completed', 'invoiced'].includes(j.status))

  const revenueThis = (start: Date, end: Date) =>
    paidJobs.filter(j => isInRange(new Date(j.scheduledDate), start, end))
      .reduce((sum, j) => sum + j.totalPrice, 0)

  const revenueWeek = revenueThis(weekStart, weekEnd)
  const revenueMonth = revenueThis(monthStart, monthEnd)
  const revenueYear = revenueThis(yearStart, yearEnd)
  const revenueAllTime = paidJobs.reduce((sum, j) => sum + j.totalPrice, 0)

  const countWeek = useCountUp(revenueWeek)
  const countMonth = useCountUp(revenueMonth)
  const countYear = useCountUp(revenueYear)
  const countAllTime = useCountUp(revenueAllTime)

  const outstandingTotal = invoices
    .filter(i => i.status === 'unpaid' || i.status === 'overdue')
    .reduce((sum, i) => sum + i.total, 0)
  const outstandingCount = invoices.filter(i => i.status === 'unpaid' || i.status === 'overdue').length

  const todayJobs = jobs.filter(j => {
    const d = new Date(j.scheduledDate)
    return d.toDateString() === today.toDateString() && j.status !== 'cancelled'
  })
  const weekJobs = jobs.filter(j =>
    isInRange(new Date(j.scheduledDate), weekStart, weekEnd) && j.status !== 'cancelled'
  )
  const completedThisMonth = paidJobs.filter(j =>
    isInRange(new Date(j.scheduledDate), monthStart, monthEnd)
  ).length
  const recurringCount = customers.filter(c => c.status === 'recurring').length

  const periods = chartPeriod === 'monthly' ? getLast12Months() : getLast12Weeks()
  const chartData = periods.map(({ label, start, end }) => ({
    period: label,
    revenue: paidJobs
      .filter(j => isInRange(new Date(j.scheduledDate), start, end))
      .reduce((s, j) => s + j.totalPrice, 0),
  }))

  const customerMap: Record<number, string> = {}
  customers.forEach(c => { if (c.id) customerMap[c.id] = c.name })

  const isEmpty = customers.length === 0 && jobs.length === 0

  if (isEmpty) {
    return (
      <div className="p-6 lg:p-8 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Welcome to SqueegeeHQ</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8">Your window washing business, all in one place. Get started below.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link to="/customers" className="flex flex-col items-start gap-3 p-5 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:border-brand-400 transition-colors">
            <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/30 rounded-xl flex items-center justify-center">
              <Users size={20} className="text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 dark:text-white">Add a Customer</p>
              <p className="text-sm text-gray-500 mt-0.5">Start building your client list</p>
            </div>
          </Link>
          <Link to="/jobs" className="flex flex-col items-start gap-3 p-5 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:border-brand-400 transition-colors">
            <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
              <Calendar size={20} className="text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 dark:text-white">Schedule a Job</p>
              <p className="text-sm text-gray-500 mt-0.5">Add your first job to the calendar</p>
            </div>
          </Link>
          <Link to="/map" className="flex flex-col items-start gap-3 p-5 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:border-brand-400 transition-colors">
            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-xl flex items-center justify-center">
              <Map size={20} className="text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 dark:text-white">Go Door Knocking</p>
              <p className="text-sm text-gray-500 mt-0.5">Log knocks and close sales on the map</p>
            </div>
          </Link>
          <Link to="/settings" className="flex flex-col items-start gap-3 p-5 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:border-brand-400 transition-colors">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <Plus size={20} className="text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 dark:text-white">Set Up Business Info</p>
              <p className="text-sm text-gray-500 mt-0.5">Name, phone, service area</p>
            </div>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
          {today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Money counters */}
      <div className="grid grid-cols-2 gap-3">
        <div className="stat-card">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">This Week</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatCurrency(countWeek)}</p>
          <p className="text-xs text-gray-400 mt-0.5">{weekJobs.length} jobs</p>
        </div>
        <div className="stat-card">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">This Month</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{formatCurrency(countMonth)}</p>
          <p className="text-xs text-gray-400 mt-0.5">{completedThisMonth} completed</p>
        </div>
        <div className="stat-card">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">This Year</p>
          <p className="text-2xl font-bold text-brand-600 dark:text-brand-400 mt-1">{formatCurrency(countYear)}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">All Time</p>
          <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{formatCurrency(countAllTime)}</p>
          <p className="text-xs text-gray-400 mt-0.5">{paidJobs.length} jobs total</p>
        </div>
      </div>

      {/* Outstanding + quick stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="stat-card flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center flex-shrink-0">
            <AlertCircle size={18} className="text-amber-500" />
          </div>
          <div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{formatCurrency(outstandingTotal)}</p>
            <p className="text-xs text-gray-500">{outstandingCount} unpaid invoice{outstandingCount !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <div className="stat-card flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center flex-shrink-0">
            <Users size={18} className="text-green-500" />
          </div>
          <div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{customers.length}</p>
            <p className="text-xs text-gray-500">{recurringCount} recurring</p>
          </div>
        </div>
      </div>

      {/* Revenue chart */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Revenue</h2>
          <div className="flex gap-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-0.5">
            {(['weekly', 'monthly'] as ChartPeriod[]).map(p => (
              <button
                key={p}
                onClick={() => setChartPeriod(p)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors capitalize ${
                  chartPeriod === p
                    ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={chartData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" className="dark:stroke-gray-700" />
            <XAxis dataKey="period" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
            <Tooltip
              formatter={(v: number) => [formatCurrency(v), 'Revenue']}
              contentStyle={{ borderRadius: '12px', border: 'none', fontSize: '12px' }}
            />
            <Bar dataKey="revenue" fill="#2563eb" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Today's jobs */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Today's Jobs</h2>
          <Link to="/jobs" className="text-xs text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1">
            All jobs <ArrowRight size={12} />
          </Link>
        </div>
        {todayJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Calendar size={28} className="text-gray-300 dark:text-gray-600 mb-2" />
            <p className="text-sm text-gray-400">No jobs scheduled today</p>
            <Link to="/jobs" className="text-xs text-brand-600 mt-1">Schedule one →</Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {todayJobs.map(job => (
              <div key={job.id} className="flex items-center gap-3 px-4 py-3">
                <div className="w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center flex-shrink-0">
                  <Clock size={14} className="text-brand-600 dark:text-brand-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {customerMap[job.customerId] || 'Unknown'}
                  </p>
                  <p className="text-xs text-gray-500">{job.scheduledTime}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(job.totalPrice)}</span>
                  <JobStatusBadge status={job.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity */}
      {activityLog.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            <Activity size={15} className="text-gray-400" /> Recent Activity
          </h2>
          <div className="space-y-3">
            {activityLog.map(entry => {
              const Icon = activityIcons[entry.type] ?? Activity
              return (
                <div key={entry.id} className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon size={12} className="text-gray-500 dark:text-gray-400" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">{entry.description}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{formatDate(new Date(entry.createdAt))}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
