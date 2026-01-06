import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getDashboardPath, isRouteAccessible } from '@/lib/routes'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { UserRole } from '@prisma/client'

interface RoleDashboardLayoutProps {
  children: React.ReactNode
  params: Promise<{ role: string }>
}

export default async function RoleDashboardLayout({
  children,
  params
}: RoleDashboardLayoutProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params
  
  if (!session) {
    redirect('/login')
  }

  // Get the correct dashboard path for the user's role
  const userDashboardPath = getDashboardPath(session.user.role as UserRole)
  
  // Map route role string to UserRole enum
  const roleMapping: Record<string, UserRole> = {
    'admin': 'ADMIN',
    'owner': 'OWNER',
    'pharmacist': 'PHARMACIST',
    'technician': 'TECHNICIAN',
    'inventory-manager': 'INVENTORY_MANAGER',
  }

  const routeUserRole = roleMapping[routeRole]
  
  // If user is trying to access a different role's dashboard, redirect them to their own
  if (routeUserRole !== session.user.role) {
    redirect(userDashboardPath)
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar user={session.user} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header user={session.user} />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}

