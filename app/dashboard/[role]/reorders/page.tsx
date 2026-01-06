import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewPurchaseOrders } from '@/lib/permissions'
import ReorderSuggestions from '@/components/reorders/ReorderSuggestions'

interface ReordersPageProps {
  params: Promise<{ role: string }>
}

export default async function ReordersPage({ params }: ReordersPageProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params
  
  if (!session) {
    redirect('/login')
  }

  // Verify user is accessing their own role's dashboard
  const userDashboardPath = getDashboardPath(session.user.role as UserRole)
  const roleMapping: Record<string, UserRole> = {
    'admin': 'ADMIN',
    'owner': 'OWNER',
    'pharmacist': 'PHARMACIST',
    'technician': 'TECHNICIAN',
    'inventory-manager': 'INVENTORY_MANAGER',
  }
  const routeUserRole = roleMapping[routeRole]
  
  if (routeUserRole !== session.user.role) {
    redirect(userDashboardPath)
  }

  // Check if user can view purchase orders (reorders are part of PO management)
  if (!canViewPurchaseOrders(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = await import('@/lib/permissions').then(m => m.canManagePurchaseOrders(session.user.role))

  return <ReorderSuggestions canManage={canManage} />
}

