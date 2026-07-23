import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2, Receipt, Fuel, Package, Megaphone, MoreHorizontal } from 'lucide-react'
import { db } from '../db/database'
import { formatCurrencyDecimal } from '../utils/format'
import { formatDate, getMonthRange, getWeekRange } from '../utils/dates'
import BottomSheet from '../components/layout/BottomSheet'
import type { Expense, ExpenseCategory } from '../types'

const CATEGORY_CONFIG: Record<ExpenseCategory, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  supplies:  { label: 'Supplies',   icon: Package,      color: 'text-blue-600',   bg: 'bg-blue-50 dark:bg-blue-900/20' },
  gas:       { label: 'Gas',        icon: Fuel,         color: 'text-amber-600',  bg: 'bg-amber-50 dark:bg-amber-900/20' },
  equipment: { label: 'Equipment',  icon: Receipt,      color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' },
  marketing: { label: 'Marketing',  icon: Megaphone,    color: 'text-pink-600',   bg: 'bg-pink-50 dark:bg-pink-900/20' },
  other:     { label: 'Other',      icon: MoreHorizontal, color: 'text-gray-600', bg: 'bg-gray-100 dark:bg-gray-800' },
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

export default function Expenses() {
  const [showForm, setShowForm] = useState(false)
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('supplies')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(todayStr)
  const [saving, setSaving] = useState(false)

  const expenses = useLiveQuery(() => db.expenses.orderBy('date').reverse().toArray()) ?? []

  const today = new Date()
  const { start: weekStart, end: weekEnd } = getWeekRange(today)
  const { start: monthStart, end: monthEnd } = getMonthRange(today)

  const totalMonth = expenses
    .filter(e => new Date(e.date) >= monthStart && new Date(e.date) <= monthEnd)
    .reduce((s, e) => s + e.amount, 0)
  const totalWeek = expenses
    .filter(e => new Date(e.date) >= weekStart && new Date(e.date) <= weekEnd)
    .reduce((s, e) => s + e.amount, 0)

  const byCategory = Object.keys(CATEGORY_CONFIG).reduce((acc, cat) => {
    const total = expenses
      .filter(e => new Date(e.date) >= monthStart && new Date(e.date) <= monthEnd && e.category === cat)
      .reduce((s, e) => s + e.amount, 0)
    if (total > 0) acc[cat] = total
    return acc
  }, {} as Record<string, number>)

  const handleSave = async () => {
    if (!amount || Number(amount) <= 0) return
    setSaving(true)
    try {
      await db.expenses.add({
        amount: Number(amount),
        category,
        description: description.trim(),
        date: new Date(date + 'T12:00:00'),
        createdAt: new Date(),
      })
      setAmount('')
      setDescription('')
      setDate(todayStr())
      setCategory('supplies')
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    await db.expenses.delete(id)
  }

  // Group expenses by month label
  const grouped: Record<string, Expense[]> = {}
  expenses.forEach(e => {
    const key = new Date(e.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(e)
  })

  return (
    <div className="p-4 lg:p-8 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Expenses</h1>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold active:scale-95 transition-transform"
        >
          <Plus size={16} /> Log Expense
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="stat-card border-l-4 border-red-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">This Week</p>
          <p className="text-xl font-bold text-red-500 mt-0.5">{formatCurrencyDecimal(totalWeek)}</p>
        </div>
        <div className="stat-card border-l-4 border-orange-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">This Month</p>
          <p className="text-xl font-bold text-orange-500 mt-0.5">{formatCurrencyDecimal(totalMonth)}</p>
        </div>
      </div>

      {/* Category breakdown */}
      {Object.keys(byCategory).length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-gray-700 mb-5">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">This Month by Category</p>
          <div className="space-y-2">
            {Object.entries(byCategory).sort(([,a],[,b]) => b - a).map(([cat, total]) => {
              const cfg = CATEGORY_CONFIG[cat as ExpenseCategory]
              const Icon = cfg.icon
              const pct = totalMonth > 0 ? Math.round((total / totalMonth) * 100) : 0
              return (
                <div key={cat} className="flex items-center gap-3">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                    <Icon size={13} className={cfg.color} />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-0.5">
                      <span className="text-gray-700 dark:text-gray-300">{cfg.label}</span>
                      <span className="font-semibold text-gray-900 dark:text-white">{formatCurrencyDecimal(total)}</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full">
                      <div className="h-full bg-brand-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Expense list */}
      {expenses.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <Receipt size={36} className="text-gray-300 dark:text-gray-600 mb-2" />
          <p className="text-sm text-gray-400">No expenses logged yet</p>
          <p className="text-xs text-gray-400 mt-1">Track gas, supplies, equipment and more</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([month, items]) => (
            <div key={month}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{month}</p>
                <p className="text-xs font-semibold text-red-500">{formatCurrencyDecimal(items.reduce((s, e) => s + e.amount, 0))}</p>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm">
                {items.map((e, i) => {
                  const cfg = CATEGORY_CONFIG[e.category]
                  const Icon = cfg.icon
                  return (
                    <div key={e.id} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}`}>
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.bg}`}>
                        <Icon size={14} className={cfg.color} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{e.description || cfg.label}</p>
                        <p className="text-xs text-gray-400">{formatDate(new Date(e.date))}</p>
                      </div>
                      <span className="text-sm font-bold text-red-500 flex-shrink-0">-{formatCurrencyDecimal(e.amount)}</span>
                      <button
                        onClick={() => handleDelete(e.id!)}
                        className="p-1.5 text-gray-300 hover:text-red-400 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Expense Sheet */}
      <BottomSheet open={showForm} onClose={() => setShowForm(false)} title="Log Expense" snapHeight="tall">
        <div className="space-y-4">
          {/* Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Amount ($)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-lg font-bold">$</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-9 pr-4 py-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-lg font-bold"
                autoFocus
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Category</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(CATEGORY_CONFIG) as [ExpenseCategory, typeof CATEGORY_CONFIG[ExpenseCategory]][]).map(([cat, cfg]) => {
                const Icon = cfg.icon
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl text-sm font-medium transition-all ${
                      category === cat
                        ? `ring-2 ring-brand-500 ${cfg.bg} ${cfg.color}`
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    <Icon size={16} /> {cfg.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Description (optional)</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g. Squeegees from Home Depot"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          {/* Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Date</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={saving || !amount || Number(amount) <= 0}
            className="w-full py-4 rounded-xl bg-red-500 text-white font-bold text-base active:scale-95 transition-transform disabled:opacity-50"
          >
            {saving ? 'Saving...' : `Log ${amount ? formatCurrencyDecimal(Number(amount)) : ''} Expense`}
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}
