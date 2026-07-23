import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { Download, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency } from '../utils/format'
import { getLast12Months, getLast12Weeks, isInRange } from '../utils/dates'

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316']

function Trend({ pct }: { pct: number }) {
  if (pct === 0) return <span className="flex items-center gap-1 text-gray-400 text-xs"><Minus size={12} /> —</span>
  const positive = pct > 0
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${positive ? 'text-emerald-600' : 'text-red-500'}`}>
      {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {positive ? '+' : ''}{pct.toFixed(1)}% vs prior
    </span>
  )
}

export default function Reports() {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('monthly')

  const jobs = useLiveQuery(() => db.jobs.toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const pins = useLiveQuery(() => db.mapPins.toArray()) ?? []

  const paidJobs = jobs.filter(j => ['paid', 'completed', 'invoiced'].includes(j.status))

  const months = getLast12Months()
  const weeks = getLast12Weeks()
  const periods = period === 'monthly' ? months : weeks

  const customerMap: Record<number, string> = {}
  customers.forEach(c => { if (c.id) customerMap[c.id] = c.name })

  // Revenue over time
  const revenueData = periods.map(({ label, start, end }) => {
    const periodJobs = paidJobs.filter(j => isInRange(new Date(j.scheduledDate), start, end))
    return {
      period: label,
      revenue: periodJobs.reduce((s, j) => s + j.totalPrice, 0),
      profit: periodJobs.reduce((s, j) => s + (j.estimatedCost ? j.totalPrice - j.estimatedCost : j.totalPrice), 0),
      count: periodJobs.length,
    }
  })

  // Current vs prior period
  const curIdx = revenueData.length - 1
  const prevIdx = revenueData.length - 2
  const curRevenue = revenueData[curIdx]?.revenue ?? 0
  const prevRevenue = revenueData[prevIdx]?.revenue ?? 0
  const revPct = prevRevenue === 0 ? 0 : ((curRevenue - prevRevenue) / prevRevenue) * 100

  // Revenue by service type
  const serviceRevenue: Record<string, number> = {}
  paidJobs.forEach(j => {
    j.services.forEach(s => {
      const cat = s.name
      serviceRevenue[cat] = (serviceRevenue[cat] ?? 0) + s.price
    })
  })
  const serviceData = Object.entries(serviceRevenue)
    .map(([name, value]) => ({ name: name.replace(' – ', '\n'), value, shortName: name.split('–')[0].trim() }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)

  // Top customers by LTV
  const customerRevenue: Record<number, number> = {}
  paidJobs.forEach(j => {
    customerRevenue[j.customerId] = (customerRevenue[j.customerId] ?? 0) + j.totalPrice
  })
  const topCustomers = Object.entries(customerRevenue)
    .map(([id, revenue]) => ({ name: customerMap[Number(id)] || 'Unknown', revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10)

  // Job completion stats
  const totalJobs = jobs.filter(j => j.status !== 'cancelled').length
  const completedJobs = paidJobs.length
  const completionRate = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0
  const avgJobValue = completedJobs > 0 ? paidJobs.reduce((s, j) => s + j.totalPrice, 0) / completedJobs : 0

  // Door-knock conversion
  const totalPins = pins.length
  const soldPins = pins.filter(p => p.status === 'sold').length
  const convRate = totalPins > 0 ? Math.round((soldPins / totalPins) * 100) : 0

  const exportCSV = () => {
    const rows = [
      ['Period', 'Revenue', 'Jobs'],
      ...revenueData.map(d => [d.period, d.revenue.toFixed(2), d.count]),
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `squegeehq-report-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Business performance overview</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
            {(['weekly', 'monthly'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
                  period === p ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            onClick={exportCSV}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Current Period Revenue</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(curRevenue)}</p>
          <Trend pct={revPct} />
        </div>
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Avg Job Value</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(avgJobValue)}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Completion Rate</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{completionRate}%</p>
          <p className="text-xs text-gray-400">{completedJobs} of {totalJobs} jobs</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Door-Knock Conv.</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{convRate}%</p>
          <p className="text-xs text-gray-400">{soldPins} sales from {totalPins} knocks</p>
        </div>
      </div>

      {/* Revenue chart */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-6">Revenue Over Time</h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={revenueData} margin={{ left: -20, right: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" className="dark:stroke-gray-700" />
            <XAxis dataKey="period" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
            <Tooltip formatter={(v: number, name: string) => [formatCurrency(v), name === 'revenue' ? 'Revenue' : 'Est. Profit']} contentStyle={{ borderRadius: '12px', border: 'none', fontSize: '13px' }} />
            <Legend formatter={v => v === 'revenue' ? 'Revenue' : 'Est. Profit'} />
            <Bar dataKey="revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
            <Bar dataKey="profit" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Service breakdown + top customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Service revenue */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Revenue by Service</h2>
          <div className="space-y-3">
            {serviceData.map((item, i) => {
              const pct = Math.round((item.value / (serviceData[0]?.value ?? 1)) * 100)
              return (
                <div key={item.name}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700 dark:text-gray-300 truncate">{item.shortName}</span>
                    <span className="font-semibold text-gray-900 dark:text-white">{formatCurrency(item.value)}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: COLORS[i % COLORS.length] }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Top customers */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Top Customers by Revenue</h2>
          <div className="space-y-3">
            {topCustomers.map((c, i) => {
              const pct = Math.round((c.revenue / (topCustomers[0]?.revenue ?? 1)) * 100)
              return (
                <div key={c.name}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700 dark:text-gray-300 flex items-center gap-2">
                      <span className="text-xs text-gray-400 w-4 text-right">#{i + 1}</span>
                      {c.name}
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(c.revenue)}</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Door-knock breakdown */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Door-Knocking Breakdown</h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {([
            { status: 'sold', label: 'Sold', color: '#10b981' },
            { status: 'interested', label: 'Interested', color: '#f59e0b' },
            { status: 'callback', label: 'Callback', color: '#3b82f6' },
            { status: 'not-home', label: 'Not Home', color: '#f97316' },
            { status: 'not-interested', label: 'Not Interested', color: '#ef4444' },
          ] as const).map(({ status, label, color }) => {
            const count = pins.filter(p => p.status === status).length
            const pct = totalPins > 0 ? Math.round((count / totalPins) * 100) : 0
            return (
              <div key={status} className="text-center">
                <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-2"
                  style={{ backgroundColor: color + '20', border: `3px solid ${color}` }}>
                  <span className="text-sm font-bold" style={{ color }}>{pct}%</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{count}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
