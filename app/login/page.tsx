'use client'

import { signIn, getSession } from 'next-auth/react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import PublicHeader from '@/components/layout/PublicHeader'
import PublicFooter from '@/components/layout/PublicFooter'
import { Copy, Check, ShieldCheck, Briefcase, Pill, Wrench, Package } from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null)

  const handleCopyEmail = async (emailToCopy: string, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card click when copying
    try {
      await navigator.clipboard.writeText(emailToCopy)
      setCopiedEmail(emailToCopy)
      setTimeout(() => setCopiedEmail(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false
      })

      if (result?.error) {
        setError('Invalid email or password. Please try again.')
      } else {
        // Get session to access user role and redirect to role-specific dashboard
        try {
          const session = await getSession()
          if (session?.user?.role) {
            const dashboardPath = getDashboardPath(session.user.role as UserRole)
            window.location.href = dashboardPath
          } else {
            // Fallback: redirect will be handled by middleware
            window.location.href = '/dashboard'
          }
        } catch (err) {
          // Fallback redirect
          window.location.href = '/dashboard'
        }
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-green-50">
      {/* Public Header */}
      <PublicHeader />

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center py-12">
        <div className="w-full max-w-md px-6">

        {/* Login Card */}
        <div className="bg-white rounded-xl shadow-xl p-8 border border-gray-200">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">
            Sign in to your account
          </h2>

          {error && (
            <div className="mb-6">
              <ErrorMessage message={error} onDismiss={() => setError('')} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              disabled={loading}
              autoComplete="email"
            />

            <PasswordInput
              label="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              disabled={loading}
              autoComplete="current-password"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              disabled={loading}
              className="w-full"
            >
              Sign in
            </Button>
          </form>

          {/* Test Credentials Demo Grid */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm font-medium text-gray-700 mb-4 text-center">
              Demo Credentials for Testing
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Admin */}
              <div
                onClick={() => {
                  setEmail('admin@pharmacy.com')
                  setPassword('password123')
                }}
                className="text-left p-3 bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 rounded-lg hover:border-purple-300 hover:shadow-sm transition-all cursor-pointer group relative"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-purple-600" />
                    <span className="text-xs font-semibold text-purple-800">Admin</span>
                  </div>
                  <button
                    onClick={(e) => handleCopyEmail('admin@pharmacy.com', e)}
                    className="p-1.5 hover:bg-purple-200 rounded transition-colors"
                    title="Copy email"
                  >
                    {copiedEmail === 'admin@pharmacy.com' ? (
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-purple-600" />
                    )}
                  </button>
                </div>
                <div className="text-xs text-purple-700 font-mono truncate group-hover:text-purple-900 pr-8">
                  admin@pharmacy.com
                </div>
              </div>

              {/* Owner */}
              <div
                onClick={() => {
                  setEmail('owner@pharmacy.com')
                  setPassword('password123')
                }}
                className="text-left p-3 bg-gradient-to-br from-indigo-50 to-indigo-100 border border-indigo-200 rounded-lg hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group relative"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-indigo-600" />
                    <span className="text-xs font-semibold text-indigo-800">Owner</span>
                  </div>
                  <button
                    onClick={(e) => handleCopyEmail('owner@pharmacy.com', e)}
                    className="p-1.5 hover:bg-indigo-200 rounded transition-colors"
                    title="Copy email"
                  >
                    {copiedEmail === 'owner@pharmacy.com' ? (
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-indigo-600" />
                    )}
                  </button>
                </div>
                <div className="text-xs text-indigo-700 font-mono truncate group-hover:text-indigo-900 pr-8">
                  owner@pharmacy.com
                </div>
              </div>

              {/* Pharmacist */}
              <div
                onClick={() => {
                  setEmail('pharmacist@freetownpharmacy.com')
                  setPassword('password123')
                }}
                className="text-left p-3 bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer group relative"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Pill className="w-5 h-5 text-blue-600" />
                    <span className="text-xs font-semibold text-blue-800">Pharmacist</span>
                  </div>
                  <button
                    onClick={(e) => handleCopyEmail('pharmacist@freetownpharmacy.com', e)}
                    className="p-1.5 hover:bg-blue-200 rounded transition-colors"
                    title="Copy email"
                  >
                    {copiedEmail === 'pharmacist@freetownpharmacy.com' ? (
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-blue-600" />
                    )}
                  </button>
                </div>
                <div className="text-xs text-blue-700 font-mono truncate group-hover:text-blue-900 pr-8">
                  pharmacist@freetownpharmacy.com
                </div>
              </div>

              {/* Technician */}
              <div
                onClick={() => {
                  setEmail('technician@freetownpharmacy.com')
                  setPassword('password123')
                }}
                className="text-left p-3 bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-200 rounded-lg hover:border-gray-300 hover:shadow-sm transition-all cursor-pointer group relative"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-5 h-5 text-gray-600" />
                    <span className="text-xs font-semibold text-gray-800">Technician</span>
                  </div>
                  <button
                    onClick={(e) => handleCopyEmail('technician@freetownpharmacy.com', e)}
                    className="p-1.5 hover:bg-gray-200 rounded transition-colors"
                    title="Copy email"
                  >
                    {copiedEmail === 'technician@freetownpharmacy.com' ? (
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-gray-600" />
                    )}
                  </button>
                </div>
                <div className="text-xs text-gray-700 font-mono truncate group-hover:text-gray-900 pr-8">
                  technician@freetownpharmacy.com
                </div>
              </div>

              {/* Inventory Manager */}
              <div
                onClick={() => {
                  setEmail('inventory@pharmacy.com')
                  setPassword('password123')
                }}
                className="text-left p-3 bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-lg hover:border-green-300 hover:shadow-sm transition-all cursor-pointer group relative sm:col-span-2"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Package className="w-5 h-5 text-green-600" />
                    <span className="text-xs font-semibold text-green-800">Inventory Manager</span>
                  </div>
                  <button
                    onClick={(e) => handleCopyEmail('inventory@pharmacy.com', e)}
                    className="p-1.5 hover:bg-green-200 rounded transition-colors"
                    title="Copy email"
                  >
                    {copiedEmail === 'inventory@pharmacy.com' ? (
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-green-600" />
                    )}
                  </button>
                </div>
                <div className="text-xs text-green-700 font-mono truncate group-hover:text-green-900 pr-8">
                  inventory@pharmacy.com
                </div>
              </div>
            </div>
            <div className="mt-4 text-center">
              <div className="flex items-center justify-center gap-2">
                <p className="text-xs text-gray-500">
                  <span className="font-semibold">Password for all:</span>{' '}
                  <span className="font-mono bg-gray-100 px-2 py-1 rounded">password123</span>
                </p>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText('password123')
                      // Visual feedback could be added here
                    } catch (err) {
                      console.error('Failed to copy:', err)
                    }
                  }}
                  className="p-1 hover:bg-gray-100 rounded transition-colors"
                  title="Copy password"
                >
                  <Copy className="w-3.5 h-3.5 text-gray-500" />
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Click any card to auto-fill credentials • Click copy icon to copy email
              </p>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Public Footer */}
      <PublicFooter />
    </div>
  )
}

