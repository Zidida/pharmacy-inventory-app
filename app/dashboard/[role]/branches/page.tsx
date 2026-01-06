import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canManageBranches } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import BranchesList from '@/components/branches/BranchesList'

interface BranchesPageProps {
  params: Promise<{ role: string }>
}

export default async function BranchesPage({ params }: BranchesPageProps) {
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

  if (!canManageBranches(session.user.role)) {
    redirect(userDashboardPath)
  }

  // Fetch branches and locations
  const [branches, countries] = await Promise.all([
    prisma.branch.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      include: {
        country: { select: { id: true, name: true } },
        region: { select: { id: true, name: true } },
        district: { select: { id: true, name: true } },
        _count: {
          select: {
            users: true,
            stockLevels: true,
            sales: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.country.findMany({
      where: { isActive: true },
      include: {
        regions: {
          include: {
            districts: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
  ])

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Branch Management</h1>
      <BranchesList initialBranches={branches} countries={countries} />
    </div>
  )
}

