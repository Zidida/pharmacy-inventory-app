'use client'

import React, { useEffect, useRef, useState } from 'react'

interface DropdownProps {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: 'left' | 'right'
}

export const Dropdown: React.FC<DropdownProps> = ({
  trigger,
  children,
  align = 'right'
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState<{ right?: string; left?: string }>({})
  const dropdownRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    const updatePosition = () => {
      if (isOpen && menuRef.current && dropdownRef.current) {
        const triggerRect = dropdownRef.current.getBoundingClientRect()
        const menuWidth = 256 // w-64 = 256px
        const viewportWidth = window.innerWidth
        const minSpacing = 16 // Minimum padding from viewport edge
        
        if (align === 'right') {
          // Calculate space available on the right side
          const spaceOnRight = viewportWidth - triggerRect.right
          
          // If there's enough space, align to right edge of trigger
          if (spaceOnRight >= menuWidth + minSpacing) {
            setPosition({ right: '0', left: 'auto' })
          } else {
            // Not enough space on right, position to fit within viewport
            // Calculate how much we need to shift left
            const overflow = menuWidth + minSpacing - spaceOnRight
            // Position from viewport right edge with padding
            const rightPos = viewportWidth - triggerRect.right - menuWidth
            setPosition({ right: `${Math.max(minSpacing, rightPos)}px`, left: 'auto' })
            
            // Adjust maxWidth if needed to fit
            if (menuRef.current) {
              menuRef.current.style.maxWidth = `${Math.min(menuWidth, spaceOnRight - minSpacing)}px`
            }
          }
        } else {
          setPosition({ left: '0', right: 'auto' })
        }
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      // Use requestAnimationFrame to ensure DOM is updated
      requestAnimationFrame(() => {
        updatePosition()
      })
      window.addEventListener('resize', updatePosition)
      window.addEventListener('scroll', updatePosition)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition)
    }
  }, [isOpen, align])

  return (
    <div className="relative" ref={dropdownRef}>
      <div onClick={() => setIsOpen(!isOpen)}>
        {trigger}
      </div>
      {isOpen && (
        <div
          ref={menuRef}
          className="absolute z-50 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
          style={{
            ...position,
            maxWidth: 'calc(100vw - 32px)',
            minWidth: '200px'
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}

