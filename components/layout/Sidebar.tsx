'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { UserRole } from '@prisma/client'
import { clsx } from 'clsx'
import { getRoleRoutes } from '@/lib/routes'
import {
  LayoutDashboard,
  Pill,
  Package,
  ShoppingCart,
  Receipt,
  Users,
  Building2,
  Bell,
  TrendingUp,
  User,
  Settings,
  FileText,
  ClipboardList,
  LogOut,
  Boxes
} from 'lucide-react'
import React from 'react'
import {
  canViewMedications,
  canViewBatches,
  canViewInventory,
  canViewSuppliers,
  canViewPurchaseOrders,
  canManagePurchaseOrders,
  canViewCustomers,
  canViewPrescriptions,
  canProcessSales,
  canViewSales,
  canManageSettings,
  canManageBranches,
  canManageUsers
} from '@/lib/permissions'

interface SidebarProps {
  user: {
    name: string
    role: UserRole
    email: string
  }
}

interface MenuItem {
  key: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname()
  const routes = getRoleRoutes(user.role)

  const menuItems: MenuItem[] = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ]

  // Phase 2: Core Inventory Management - only show if user has access
  if (canViewMedications(user.role)) {
    menuItems.push({ key: 'medications', label: 'Medications', icon: Pill })
  }

  if (canViewBatches(user.role)) {
    menuItems.push({ key: 'batches', label: 'Batches', icon: Boxes })
  }

  if (canViewInventory(user.role)) {
    menuItems.push({ key: 'inventory', label: 'Inventory', icon: Package })
  }

  // Phase 3: Purchase & Supply Chain - only for users with access
  if (canViewSuppliers(user.role)) {
    menuItems.push({ key: 'suppliers', label: 'Suppliers', icon: Building2 })
  }

  if (canViewPurchaseOrders(user.role)) {
    menuItems.push({ key: 'purchaseOrders', label: 'Purchase Orders', icon: ShoppingCart })
    // Reorder suggestions only for users who can manage purchase orders
    if (canManagePurchaseOrders(user.role)) {
      menuItems.push({ key: 'reorders', label: 'Reorder Suggestions', icon: TrendingUp })
    }
  }

  // Phase 4: Sales & Point of Sale - only for users with access
  if (canViewCustomers(user.role)) {
    menuItems.push({ key: 'customers', label: 'Customers', icon: Users })
  }

  if (canViewPrescriptions(user.role)) {
    menuItems.push({ key: 'prescriptions', label: 'Prescriptions', icon: FileText })
  }

  if (canProcessSales(user.role)) {
    menuItems.push({ key: 'pos', label: 'Point of Sale', icon: Receipt })
  }

  if (canViewSales(user.role)) {
    menuItems.push({ key: 'sales', label: 'Sales History', icon: Receipt })
  }

  // Role-specific menu items
  if (user.role === 'ADMIN' || user.role === 'OWNER') {
    menuItems.push({ key: 'users', label: 'Users', icon: User })
    menuItems.push({ key: 'branches', label: 'Branches', icon: Building2 })
    menuItems.push({ key: 'settings', label: 'Settings', icon: Settings })
  }

  // Alerts and Reports (to be implemented in future phases)
  // if (canViewAlerts(user.role)) {
  //   menuItems.push({ key: 'alerts', label: 'Alerts', icon: Bell })
  // }

  // if (canViewReports(user.role)) {
  //   menuItems.push({ key: 'reports', label: 'Reports', icon: TrendingUp })
  // }

  return (
    <div className="w-64 bg-gradient-to-b from-teal-700 to-teal-800 text-white flex flex-col shadow-xl">
      {/* Header */}
      <div className="p-6 border-b border-teal-600">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold">PIMS</h1>
          </div>
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const href = routes[item.key] || routes.dashboard
          const isActive = pathname === href || pathname.startsWith(href + '/')
          const IconComponent = item.icon
          return (
            <Link
              key={item.key}
              href={href}
              className={clsx(
                'flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200',
                isActive
                  ? 'bg-white text-teal-700 shadow-md font-medium'
                  : 'text-teal-100 hover:bg-white/10 hover:text-white'
              )}
            >
              <IconComponent className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-teal-600">
        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-teal-100 hover:bg-white/10 hover:text-white transition-all duration-200"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm">Logout</span>
        </button>
      </div>
    </div>
  )
}
