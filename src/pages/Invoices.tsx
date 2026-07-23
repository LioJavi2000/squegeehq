import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  FileText, DollarSign, Share2, Download, CheckCircle,
  AlertTriangle, Clock, ChevronRight, X,
} from 'lucide-react'
import { db } from '../db/database'
import { formatCurrency, formatCurrencyDecimal } from '../utils/format'
import { formatDate } from '../utils/dates'
import { InvoiceStatusBadge } from '../components/ui/Badge'
import Button from '../components/ui/Button'
import BottomSheet from '../components/layout/BottomSheet'
import { Select } from '../components/ui/Input'
import type { Invoice, InvoiceStatus, PaymentMethod, Customer, BusinessSettings } from '../types'

function generateInvoiceText(
  invoice: Invoice,
  customer: Customer | undefined,
  biz: BusinessSettings | undefined
): string {
  const bizName = biz?.name ?? 'Your Window Washing Company'
  const bizPhone = biz?.phone ?? ''
  const invoiceNum = `INV-${String(invoice.id).padStart(4, '0')}`
  const lines = invoice.lineItems.map(l => `  • ${l.name}: ${formatCurrencyDecimal(l.price)}`).join('\n')
  return `━━━━━━━━━━━━━━━━━━
${bizName}
${bizPhone}
━━━━━━━━━━━━━━━━━━
Invoice ${invoiceNum}
Date: ${formatDate(new Date(invoice.createdAt))}
Due: ${formatDate(new Date(invoice.dueDate))}

Bill To: ${customer?.name ?? 'Customer'}

Services:
${lines}
━━━━━━━━━━━━━━━━━━
TOTAL: ${formatCurrencyDecimal(invoice.total)}
━━━━━━━━━━━━━━━━━━

Thank you for your business! 🙏
Pay via Cash, Zelle ${biz?.zellePhone ?? ''}, or Venmo @${biz?.venmoPhone ?? ''}
Questions? ${bizPhone}`
}

function generateInvoiceHTML(
  invoice: Invoice,
  customer: Customer | undefined,
  biz: BusinessSettings | undefined
): string {
  const bizName = biz?.name ?? 'Window Washing Company'
  const bizPhone = biz?.phone ?? ''
  const bizEmail = biz?.email ?? ''
  const invoiceNum = `INV-${String(invoice.id).padStart(4, '0')}`
  const rows = invoice.lineItems.map(l => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #f0f0f0;color:#374151">${l.name}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600;color:#111">${formatCurrencyDecimal(l.price)}</td>
    </tr>`).join('')

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Invoice ${invoiceNum}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, 'Inter', sans-serif; background: #f9fafb; color: #111; }
  .page { max-width: 600px; margin: 0 auto; background: white; }
  @media print { body { background: white; } .page { box-shadow: none; } .no-print { display: none; } }
</style>
</head>
<body>
<div class="page">
  <div style="background:#2563eb;padding:32px;color:white">
    <h1 style="font-size:24px;font-weight:800;margin-bottom:4px">${bizName}</h1>
    ${bizPhone ? `<p style="opacity:0.85;font-size:14px">${bizPhone}</p>` : ''}
    ${bizEmail ? `<p style="opacity:0.85;font-size:14px">${bizEmail}</p>` : ''}
  </div>
  <div style="padding:32px">
    <div style="display:flex;justify-content:space-between;margin-bottom:32px;flex-wrap:wrap;gap:16px">
      <div>
        <p style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px">Bill To</p>
        <p style="font-weight:700;font-size:16px">${customer?.name ?? 'Customer'}</p>
        ${customer?.phone ? `<p style="color:#6b7280;font-size:14px;margin-top:2px">${customer.phone}</p>` : ''}
        ${customer?.address ? `<p style="color:#6b7280;font-size:13px;margin-top:2px">${customer.address.street}, ${customer.address.city}</p>` : ''}
      </div>
      <div style="text-align:right">
        <p style="font-size:22px;font-weight:800;color:#2563eb">${invoiceNum}</p>
        <p style="font-size:13px;color:#6b7280;margin-top:4px">Date: ${formatDate(new Date(invoice.createdAt))}</p>
        <p style="font-size:13px;color:#ef4444;font-weight:600">Due: ${formatDate(new Date(invoice.dueDate))}</p>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse">
      <thead>
        <tr style="border-bottom:2px solid #e5e7eb">
          <th style="padding:8px 0;text-align:left;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em">Service</th>
          <th style="padding:8px 0;text-align:right;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em">Amount</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:16px;padding-top:16px;border-top:2px solid #111;display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:16px;font-weight:700">Total Due</span>
      <span style="font-size:28px;font-weight:800;color:#059669">${formatCurrencyDecimal(invoice.total)}</span>
    </div>
    ${invoice.status === 'paid' ? `<div style="margin-top:16px;background:#ecfdf5;border-radius:8px;padding:12px;text-align:center;color:#059669;font-weight:700">✓ PAID${invoice.paidAt ? ' — ' + formatDate(new Date(invoice.paidAt)) : ''}</div>` : ''}
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid #e5e7eb;text-align:center">
      <p style="color:#6b7280;font-size:14px;margin-bottom:8px">Pay via Cash · Zelle: ${biz?.zellePhone ?? ''} · Venmo: @${biz?.venmoPhone ?? ''}</p>
      <p style="color:#2563eb;font-weight:600;font-size:15px">Thank you for your business! 🙏</p>
    </div>
  </div>
  <div class="no-print" style="padding:24px;background:#f9fafb;text-align:center">
    <button onclick="window.print()" style="background:#2563eb;color:white;border:none;padding:12px 24px;border-radius:8px;font-size:16px;font-weight:600;cursor:pointer">
      Save / Print PDF
    </button>
  </div>
</div>
</body>
</html>`
}

export default function Invoices() {
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'all'>('all')
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null)
  const [showDetail, setShowDetail] = useState(false)
  const [markingPaid, setMarkingPaid] = useState(false)
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash')
  const [shareSuccess, setShareSuccess] = useState(false)

  const invoices = useLiveQuery(() => db.invoices.orderBy('createdAt').reverse().toArray()) ?? []
  const customers = useLiveQuery(() => db.customers.toArray()) ?? []
  const settingsList = useLiveQuery(() => db.settings.toArray()) ?? []
  const biz = settingsList[0]

  const customerMap: Record<number, Customer> = {}
  customers.forEach(c => { if (c.id) customerMap[c.id] = c })

  const filtered = invoices.filter(i => statusFilter === 'all' || i.status === statusFilter)

  const totalUnpaid = invoices.filter(i => i.status === 'unpaid').reduce((s, i) => s + i.total, 0)
  const totalOverdue = invoices.filter(i => i.status === 'overdue').reduce((s, i) => s + i.total, 0)
  const totalPaid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.total, 0)
  const statusCounts: Record<string, number> = {}
  invoices.forEach(i => { statusCounts[i.status] = (statusCounts[i.status] ?? 0) + 1 })

  const handleDownload = (invoice: Invoice) => {
    const customer = customerMap[invoice.customerId]
    const html = generateInvoiceHTML(invoice, customer, biz)
    const blob = new Blob([html], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  const handleShare = async (invoice: Invoice) => {
    const customer = customerMap[invoice.customerId]
    const text = generateInvoiceText(invoice, customer, biz)
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Invoice INV-${String(invoice.id).padStart(4, '0')} — ${customer?.name ?? ''}`,
          text,
        })
      } else {
        await navigator.clipboard.writeText(text)
        setShareSuccess(true)
        setTimeout(() => setShareSuccess(false), 2500)
      }
    } catch (e) {
      // user cancelled share
    }
  }

  const handleMarkPaid = async () => {
    if (!selectedInvoice) return
    setMarkingPaid(true)
    try {
      const now = new Date()
      await db.invoices.update(selectedInvoice.id!, { status: 'paid', paymentMethod: payMethod, paidAt: now })
      await db.jobs.update(selectedInvoice.jobId, { status: 'paid', updatedAt: now })
      await db.activityLog.add({
        type: 'invoice-paid',
        description: `Invoice paid by ${customerMap[selectedInvoice.customerId]?.name} — ${formatCurrency(selectedInvoice.total)} via ${payMethod}`,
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

  return (
    <div className="p-4 lg:p-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Invoices</h1>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="stat-card border-l-4 border-amber-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">Outstanding</p>
          <p className="text-xl font-bold text-amber-500 mt-0.5">{formatCurrency(totalUnpaid)}</p>
          <p className="text-xs text-gray-400">{statusCounts['unpaid'] ?? 0} invoices</p>
        </div>
        <div className="stat-card border-l-4 border-red-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">Overdue</p>
          <p className="text-xl font-bold text-red-500 mt-0.5">{formatCurrency(totalOverdue)}</p>
          <p className="text-xs text-gray-400">{statusCounts['overdue'] ?? 0} invoices</p>
        </div>
        <div className="stat-card border-l-4 border-emerald-400">
          <p className="text-xs text-gray-500 dark:text-gray-400">Collected</p>
          <p className="text-xl font-bold text-emerald-500 mt-0.5">{formatCurrency(totalPaid)}</p>
          <p className="text-xs text-gray-400">{statusCounts['paid'] ?? 0} paid</p>
        </div>
      </div>

      {/* Share success toast */}
      {shareSuccess && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg animate-fade-in">
          ✓ Copied to clipboard
        </div>
      )}

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
        {(['all', 'unpaid', 'overdue', 'paid'] as Array<InvoiceStatus | 'all'>).map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-colors capitalize ${
              statusFilter === s
                ? 'bg-brand-600 text-white'
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
            }`}
          >
            {s} {s !== 'all' && statusCounts[s] ? `(${statusCounts[s]})` : ''}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
            <FileText size={36} className="text-gray-300 dark:text-gray-600 mb-2" />
            <p className="text-sm text-gray-400">No invoices yet</p>
            <p className="text-xs text-gray-400 mt-1">Complete a job and tap "Create Invoice"</p>
          </div>
        ) : (
          filtered.map(invoice => {
            const customer = customerMap[invoice.customerId]
            return (
              <button
                key={invoice.id}
                onClick={() => { setSelectedInvoice(invoice); setShowDetail(true) }}
                className="w-full flex items-center gap-3 p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:border-brand-300 active:scale-[0.99] transition-all text-left"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  invoice.status === 'paid' ? 'bg-emerald-50 dark:bg-emerald-900/20' :
                  invoice.status === 'overdue' ? 'bg-red-50 dark:bg-red-900/20' :
                  'bg-amber-50 dark:bg-amber-900/20'
                }`}>
                  {invoice.status === 'paid'
                    ? <CheckCircle size={18} className="text-emerald-500" />
                    : invoice.status === 'overdue'
                    ? <AlertTriangle size={18} className="text-red-500" />
                    : <Clock size={18} className="text-amber-500" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                      {customer?.name ?? 'Unknown'}
                    </span>
                    <InvoiceStatusBadge status={invoice.status} />
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    INV-{String(invoice.id).padStart(4, '0')} · Due {formatDate(new Date(invoice.dueDate))}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <span className="text-base font-bold text-gray-900 dark:text-white">
                    {formatCurrency(invoice.total)}
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); handleShare(invoice) }}
                    className="flex items-center gap-1 text-xs text-brand-600 font-medium hover:text-brand-700 min-h-[unset]"
                  >
                    <Share2 size={12} /> Share
                  </button>
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* Invoice Detail Bottom Sheet */}
      {selectedInvoice && (
        <BottomSheet
          open={showDetail}
          onClose={() => setShowDetail(false)}
          title={`INV-${String(selectedInvoice.id).padStart(4, '0')}`}
          snapHeight="tall"
        >
          <div className="space-y-5">
            {/* Biz header */}
            <div className="bg-brand-600 text-white rounded-2xl p-4">
              <p className="font-bold text-base">{biz?.name ?? 'My Window Washing Co.'}</p>
              {biz?.phone && <p className="text-brand-200 text-sm mt-0.5">{biz.phone}</p>}
            </div>

            {/* Customer + date */}
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-gray-400 mb-0.5">Bill To</p>
                <p className="font-semibold text-gray-900 dark:text-white">
                  {customerMap[selectedInvoice.customerId]?.name ?? 'Customer'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400">Date: {formatDate(new Date(selectedInvoice.createdAt))}</p>
                <p className="text-xs font-medium text-red-500 mt-0.5">Due: {formatDate(new Date(selectedInvoice.dueDate))}</p>
              </div>
            </div>

            {/* Line items */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
              {selectedInvoice.lineItems.map((item, i) => (
                <div key={i} className={`flex justify-between px-4 py-3 text-sm ${i > 0 ? 'border-t border-gray-100 dark:border-gray-700' : ''}`}>
                  <span className="text-gray-700 dark:text-gray-300">{item.name}</span>
                  <span className="font-semibold text-gray-900 dark:text-white">{formatCurrencyDecimal(item.price)}</span>
                </div>
              ))}
              <div className="flex justify-between px-4 py-3 border-t-2 border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50">
                <span className="font-bold text-gray-900 dark:text-white">Total</span>
                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{formatCurrencyDecimal(selectedInvoice.total)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <InvoiceStatusBadge status={selectedInvoice.status} />
              {selectedInvoice.status === 'paid' && selectedInvoice.paidAt && (
                <p className="text-xs text-gray-500">Paid {formatDate(new Date(selectedInvoice.paidAt))} · {selectedInvoice.paymentMethod}</p>
              )}
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleShare(selectedInvoice)}
                className="flex items-center justify-center gap-2 py-3 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-300 font-semibold text-sm active:scale-95 transition-transform"
              >
                <Share2 size={16} /> Send via SMS
              </button>
              <button
                onClick={() => handleDownload(selectedInvoice)}
                className="flex items-center justify-center gap-2 py-3 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold text-sm active:scale-95 transition-transform"
              >
                <Download size={16} /> Download PDF
              </button>
            </div>

            {/* Venmo / Zelle */}
            {(biz?.venmoPhone || biz?.zellePhone) && selectedInvoice.status !== 'paid' && (
              <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-3 space-y-2">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Digital Payment</p>
                {biz?.venmoPhone && (
                  <a
                    href={`venmo://paycharge?txn=pay&recipients=${biz.venmoPhone}&amount=${selectedInvoice.total.toFixed(2)}&note=INV-${String(selectedInvoice.id).padStart(4,'0')}`}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#3d95ce]/10 active:scale-95 transition-transform"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#3d95ce] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">V</div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">Pay via Venmo</p>
                      <p className="text-xs text-gray-500">@{biz.venmoPhone}</p>
                    </div>
                    <span className="text-sm font-bold text-[#3d95ce]">{formatCurrencyDecimal(selectedInvoice.total)}</span>
                  </a>
                )}
                {biz?.zellePhone && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/10">
                    <div className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">Z</div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white">Pay via Zelle</p>
                      <p className="text-xs text-gray-500">{biz.zellePhone}</p>
                    </div>
                    <button
                      onClick={() => navigator.clipboard?.writeText(biz.zellePhone!)}
                      className="text-xs text-purple-600 font-medium"
                    >
                      Copy
                    </button>
                  </div>
                )}
              </div>
            )}

            {selectedInvoice.status !== 'paid' && (
              <div className="space-y-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                <Select label="Payment Method" value={payMethod} onChange={e => setPayMethod(e.target.value as PaymentMethod)}>
                  <option value="cash">Cash</option>
                  <option value="check">Check</option>
                  <option value="card">Card</option>
                  <option value="zelle">Zelle</option>
                  <option value="venmo">Venmo</option>
                  <option value="other">Other</option>
                </Select>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={handleMarkPaid}
                    disabled={markingPaid}
                    className="flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm active:scale-95 transition-transform disabled:opacity-50"
                  >
                    <CheckCircle size={16} /> Mark Paid
                  </button>
                  {selectedInvoice.status === 'unpaid' && (
                    <button
                      onClick={() => handleMarkOverdue(selectedInvoice)}
                      className="flex items-center justify-center gap-2 py-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 font-semibold text-sm active:scale-95 transition-transform"
                    >
                      Mark Overdue
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </BottomSheet>
      )}
    </div>
  )
}
