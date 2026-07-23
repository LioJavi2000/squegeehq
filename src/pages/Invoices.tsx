import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  FileText, Plus, DollarSign, Clock, CheckCircle, AlertTriangle,
  ChevronRight, X, Printer,
} from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency, formatCurrencyDecimal } from '../utils/format'
import { formatDate } from '../utils/dates'
import { InvoiceStatusBadge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import { Select } from '../components/ui/Input'
import type { Invoice, InvoiceStatus, PaymentMethod } from '../types'

export default function Invoices() {
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'all'>('all')
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [showDetail, setShowDetail] = useState(false)
  const [markingPaid, setMarkingPaid] = useState(false)
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash')

  const invoices = useLiveQuery(() => db.invoices.orderBy('createdAt').reverse().toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const settings = useLiveQuery(() => db.settings.toArray()) ?? []

  const businessName = settings[0]?.name ?? 'Crystal Clear Window Washing'
  const businessPhone = settings[0]?.phone ?? ''
  const businessEmail = settings[0]?.email ?? ''

  const customerMap: Record<number, string> = {}
  customers.forEach(c => { if (c.id) customerMap[c.id] = c.name })

  const filtered = invoices.filter(i => statusFilter === 'all' || i.status === statusFilter)

  const totalUnpaid = invoices.filter(i => i.status === 'unpaid').reduce((s, i) => s + i.total, 0)
  const totalOverdue = invoices.filter(i => i.status === 'overdue').reduce((s, i) => s + i.total, 0)
  const totalPaid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0)

  const handleMarkPaid = async () => {
    if (!selectedInvoice) return
    setMarkingPaid(true)
    try {
      const now = new Date()
      await db.invoices.update(selectedInvoice.id!, {
        status: 'paid',
        paymentMethod: payMethod,
        paidAt: now,
      })
      await db.jobs.update(selectedInvoice.jobId, { status: 'paid', updatedAt: now })
      await db.activityLog.add({
        type: 'invoice-paid',
        description: `Invoice paid by ${customerMap[selectedInvoice.customerId]} — ${formatCurrency(selectedInvoice.total)} via ${payMethod}`,
        relatedId: selectedInvoice.id,
        relatedType: 'invoice',
        createdAt: now,
      })
      setShowDetail(false)
    } finally {
      setMarkingPaid(false)
    }
  }

  const handleMarkOverdue = async (invoice: Invoice) => {
    await db.invoices.update(invoice.id!, { status: 'overdue' })
  }

  const statusCounts: Record<string, number> = {}
  invoices.forEach(i => { statusCounts[i.status] = (statusCounts[i.status] ?? 0) + 1 })

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Invoices</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{invoices.length} total invoices</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="stat-card border-l-4 border-amber-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">Outstanding</p>
          <p className="text-2xl font-bold text-amber-500 mt-1">{formatCurrency(totalUnpaid)}</p>
          <p className="text-xs text-gray-400">{statusCounts['unpaid'] ?? 0} invoices</p>
        </div>
        <div className="stat-card border-l-4 border-red-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">Overdue</p>
          <p className="text-2xl font-bold text-red-500 mt-1">{formatCurrency(totalOverdue)}</p>
          <p className="text-xs text-gray-400">{statusCounts['overdue'] ?? 0} invoices</p>
        </div>
        <div className="stat-card border-l-4 border-emerald-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">Collected</p>
          <p className="text-2xl font-bold text-emerald-500 mt-1">{formatCurrency(totalPaid)}</p>
          <p className="text-xs text-gray-400">{statusCounts['paid'] ?? 0} invoices</p>
        </div>
      </div>

      {/* Filter */}
      <div className="flex gap-2 mb-4">
        {(['all', 'unpaid', 'overdue', 'paid'] as Array<InvoiceStatus | 'all'>).map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-colors capitalize ${
              statusFilter === s
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
            }`}
          >
            {s} {s !== 'all' && statusCounts[s] !== undefined && `(${statusCounts[s]})`}
          </button>
        ))}
      </div>

      {/* Invoice list */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <FileText size={36} className="text-gray-300 dark:text-gray-600 mb-2" />
            <p className="text-sm text-gray-400">No invoices found</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.map(invoice => (
              <button
                key={invoice.id}
                onClick={() => { setSelectedInvoice(invoice); setShowDetail(true) }}
                className="w-full flex items-center gap-4 px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                  <FileText size={16} className="text-blue-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-gray-900 dark:text-white">
                      {customerMap[invoice.customerId] || 'Unknown'}
                    </span>
                    <InvoiceStatusBadge status={invoice.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-xs text-gray-400">INV-{String(invoice.id).padStart(4, '0')}</span>
                    <span className="text-xs text-gray-400">
                      {invoice.status === 'paid' && invoice.paidAt
                        ? `Paid ${formatDate(new Date(invoice.paidAt))}`
                        : `Due ${formatDate(new Date(invoice.dueDate))}`}
                    </span>
                    {invoice.status === 'overdue' && (
                      <span className="text-xs text-red-500 font-medium">OVERDUE</span>
                    )}
                  </div>
                </div>
                <span className="text-base font-bold text-gray-900 dark:text-white flex-shrink-0">
                  {formatCurrency(invoice.total)}
                </span>
                <ChevronRight size={16} className="text-gray-400 flex-shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Invoice Detail Modal */}
      {selectedInvoice && (
        <Modal open={showDetail} onClose={() => setShowDetail(false)} title={`Invoice INV-${String(selectedInvoice.id).padStart(4, '0')}`} size="md">
          <div className="space-y-5">
            {/* Business header */}
            <div className="bg-brand-600 text-white rounded-xl p-4">
              <p className="font-bold text-lg">{businessName}</p>
              {businessPhone && <p className="text-sm text-brand-200">{businessPhone}</p>}
              {businessEmail && <p className="text-sm text-brand-200">{businessEmail}</p>}
            </div>

            {/* Customer + dates */}
            <div className="flex justify-between text-sm">
              <div>
                <p className="text-xs text-gray-400 mb-0.5">Bill To</p>
                <p className="font-semibold text-gray-900 dark:text-white">{customerMap[selectedInvoice.customerId]}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400 mb-0.5">Invoice Date</p>
                <p className="font-medium text-gray-700 dark:text-gray-300">{formatDate(new Date(selectedInvoice.createdAt))}</p>
                <p className="text-xs text-gray-400 mt-1">Due: {formatDate(new Date(selectedInvoice.dueDate))}</p>
              </div>
            </div>

            {/* Line items */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
              <div className="bg-gray-50 dark:bg-gray-700/50 px-4 py-2 grid grid-cols-[1fr,auto] gap-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <span>Service</span>
                <span className="text-right">Amount</span>
              </div>
              {selectedInvoice.lineItems.map((item, i) => (
                <div key={i} className="px-4 py-3 grid grid-cols-[1fr,auto] gap-4 border-t border-gray-100 dark:border-gray-700 text-sm">
                  <span className="text-gray-700 dark:text-gray-300">{item.name}</span>
                  <span className="text-right font-medium text-gray-900 dark:text-white">{formatCurrencyDecimal(item.price)}</span>
                </div>
              ))}
              <div className="px-4 py-3 border-t-2 border-gray-200 dark:border-gray-600 flex justify-between font-bold text-gray-900 dark:text-white">
                <span>Total</span>
                <span className="text-emerald-600 dark:text-emerald-400">{formatCurrencyDecimal(selectedInvoice.total)}</span>
              </div>
            </div>

            {selectedInvoice.notes && (
              <p className="text-sm text-gray-500 italic">{selectedInvoice.notes}</p>
            )}

            <div className="flex items-center justify-between">
              <InvoiceStatusBadge status={selectedInvoice.status} />
              {selectedInvoice.status === 'paid' && (
                <p className="text-sm text-gray-500">
                  Paid via {selectedInvoice.paymentMethod} on {selectedInvoice.paidAt ? formatDate(new Date(selectedInvoice.paidAt)) : '—'}
                </p>
              )}
            </div>

            {/* Actions */}
            {selectedInvoice.status !== 'paid' && (
              <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-800">
                <Select label="Payment Method" value={payMethod} onChange={e => setPayMethod(e.target.value as PaymentMethod)}>
                  <option value="cash">Cash</option>
                  <option value="check">Check</option>
                  <option value="card">Card</option>
                  <option value="zelle">Zelle</option>
                  <option value="venmo">Venmo</option>
                  <option value="other">Other</option>
                </Select>
                <div className="flex gap-2">
                  <Button
                    variant="success"
                    className="flex-1"
                    onClick={handleMarkPaid}
                    loading={markingPaid}
                  >
                    Mark as Paid
                  </Button>
                  {selectedInvoice.status === 'unpaid' && (
                    <Button
                      variant="secondary"
                      onClick={() => handleMarkOverdue(selectedInvoice)}
                    >
                      Mark Overdue
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
