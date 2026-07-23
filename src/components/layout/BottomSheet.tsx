import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  snapHeight?: 'half' | 'tall' | 'full'
}

export default function BottomSheet({ open, onClose, title, children, snapHeight = 'half' }: BottomSheetProps) {
  const heightClass = {
    half: 'max-h-[55vh]',
    tall: 'max-h-[80vh]',
    full: 'max-h-[92vh]',
  }[snapHeight]

  useEffect(() => {
    if (open) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[500] flex flex-col justify-end lg:items-center lg:justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet — bottom drawer on mobile, centered modal on desktop */}
      <div
        className={`
          relative w-full lg:max-w-lg ${heightClass}
          bg-white dark:bg-gray-900
          lg:rounded-2xl rounded-t-3xl
          shadow-2xl border-t border-gray-200 dark:border-gray-700 lg:border
          flex flex-col animate-slide-up
        `}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1 lg:hidden flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
        </div>

        {title && (
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex-shrink-0">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 scrollbar-thin">
          {children}
        </div>
      </div>
    </div>
  )
}
