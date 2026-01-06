'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  showCloseButton?: boolean
}

export function Modal({ isOpen, onClose, title, children, size = 'md', showCloseButton = true }: ModalProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    // Don't disable body scroll - allow seeing content on left side
    // The modal itself handles scrolling internally
  }, [isOpen])

  // Only render modal when mounted
  if (!mounted) {
    return null
  }

  // Don't render anything when closed - no backdrop, no modal
  // This ensures pages display fully without any black overlay
  if (!isOpen) {
    return null
  }

  const modalContent = (
    <>
      {/* Backdrop - only covers the right side where modal is, lighter opacity */}
      <div 
        className="fixed top-0 right-0 h-full w-1/2 bg-black bg-opacity-20 transition-opacity duration-300 z-[9998]"
        onClick={onClose}
      />
      
      {/* Slide-in Modal from right - 50% width, positioned on top of content */}
      <div 
        className="fixed top-0 right-0 h-full w-1/2 bg-white shadow-2xl transform transition-transform duration-300 ease-out flex flex-col z-[9999] translate-x-0"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
      >
        {/* Header with same background color as primary button (bg-teal-600) */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between p-6 bg-teal-600 text-white flex-shrink-0 shadow-md">
            {title && (
              <h2 id="modal-title" className="text-xl font-semibold text-white">{title}</h2>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className="text-white hover:text-teal-100 transition-colors p-1 rounded-full hover:bg-teal-700 flex-shrink-0"
                aria-label="Close modal"
                type="button"
              >
                <X className="w-6 h-6" />
              </button>
            )}
          </div>
        )}
        
        {/* Scrollable Content Area - ensures buttons at bottom are always accessible */}
        <div className="flex-1 overflow-y-auto p-6 min-h-0">
          <div className="pb-4">
            {children}
          </div>
        </div>
      </div>
    </>
  )

  return createPortal(modalContent, document.body)
}
