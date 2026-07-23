import type { JobStatus, CustomerStatus, InvoiceStatus, MapPinStatus } from '../../types'

const jobStatusConfig: Record<JobStatus, { label: string; className: string }> = {
  requested: { label: 'Requested', className: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
  scheduled: { label: 'Scheduled', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  'in-progress': { label: 'In Progress', className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' },
  completed: { label: 'Completed', className: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  invoiced: { label: 'Invoiced', className: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  paid: { label: 'Paid', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  cancelled: { label: 'Cancelled', className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
}

const customerStatusConfig: Record<CustomerStatus, { label: string; className: string }> = {
  lead: { label: 'Lead', className: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
  active: { label: 'Active', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  recurring: { label: 'Recurring', className: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  inactive: { label: 'Inactive', className: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400' },
  lost: { label: 'Lost', className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
}

const invoiceStatusConfig: Record<InvoiceStatus, { label: string; className: string }> = {
  unpaid: { label: 'Unpaid', className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' },
  paid: { label: 'Paid', className: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  overdue: { label: 'Overdue', className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
}

const pinStatusConfig: Record<MapPinStatus, { label: string; emoji: string; className: string }> = {
  sold: { label: 'Sold', emoji: '🟢', className: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  interested: { label: 'Interested', emoji: '🟡', className: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' },
  'not-home': { label: 'Not Home', emoji: '🟠', className: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
  'not-interested': { label: 'Not Interested', emoji: '🔴', className: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  callback: { label: 'Callback', emoji: '🔵', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
}

interface BadgeProps {
  children?: React.ReactNode
  className?: string
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const config = jobStatusConfig[status]
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  )
}

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  const config = customerStatusConfig[status]
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  )
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const config = invoiceStatusConfig[status]
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  )
}

export function PinStatusBadge({ status }: { status: MapPinStatus }) {
  const config = pinStatusConfig[status]
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.emoji} {config.label}
    </span>
  )
}

export function Badge({ children, className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  )
}
