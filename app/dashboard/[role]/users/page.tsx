import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canManageUsers } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import UsersList from '@/components/users/UsersList'

interface UsersPageProps {
  params: Promise<{ role: string }>
}

export default async function UsersPage({ params }: UsersPageProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params

  if (!session) {
    redirect('/login')
  }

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

  if (!canManageUsers(session.user.role)) {
    redirect(userDashboardPath)
  }

  // Fetch users and branches
  const [users, branches] = await Promise.all([
    prisma.user.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        licenseNumber: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.branch.findMany({
      where: { pharmacyId: session.user.pharmacyId, isActive: true },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    }),
  ])

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">User Management</h1>
      <UsersList initialUsers={users} branches={branches} />
    </div>
  )
}

