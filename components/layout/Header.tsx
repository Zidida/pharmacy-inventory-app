'use client'

import { Bell, Search, User as UserIcon, Settings, LogOut, ChevronDown } from 'lucide-react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Dropdown } from '@/components/ui/dropdown'
import { getRoleRoutes } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { clsx } from 'clsx'

interface HeaderProps {
  user: {
    name: string
    email: string
    role: UserRole
  }
}

export default function Header({ user }: HeaderProps) {
  const router = useRouter()
  const routes = getRoleRoutes(user.role)

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case 'OWNER':
        return 'bg-purple-100 text-purple-800'
      case 'ADMIN':
        return 'bg-red-100 text-red-800'
      case 'PHARMACIST':
        return 'bg-blue-100 text-blue-800'
      case 'INVENTORY_MANAGER':
        return 'bg-green-100 text-green-800'
      case 'TECHNICIAN':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const handleLogout = () => {
    signOut({ callbackUrl: '/login' })
  }

  const handleSettings = () => {
    router.push(routes.settings)
  }

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            Welcome back, {user.name.split(' ')[0]} 👋
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage your pharmacy inventory efficiently
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search..."
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent w-64"
            />
          </div>

          {/* Notifications */}
          <button className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>

          {/* User Profile Dropdown */}
          <div className="pl-4 border-l border-gray-200 relative">
            <Dropdown
              trigger={
                <button className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                  <div className="w-10 h-10 rounded-full bg-teal-600 text-white flex items-center justify-center font-semibold cursor-pointer">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                </button>
              }
              align="right"
            >
            {/* User Info */}
            <div className="px-4 py-3 border-b border-gray-200">
              <p className="text-sm font-semibold text-gray-900">{user.name}</p>
              <p className="text-xs text-gray-500 mt-0.5 truncate">{user.email}</p>
              <span className={clsx(
                'inline-block mt-2 px-2 py-0.5 text-xs font-semibold rounded',
                getRoleBadgeColor(user.role)
              )}>
                {user.role.replace('_', ' ')}
              </span>
            </div>

            {/* Menu Items */}
            <div className="py-1">
              <button
                onClick={handleSettings}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </Dropdown>
          </div>
        </div>
      </div>
    </header>
  )
}

