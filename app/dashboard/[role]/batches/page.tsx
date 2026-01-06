import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewBatches, canManageBatches } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import BatchesList from '@/components/batches/BatchesList'

interface BatchesPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ 
    page?: string
    medicationId?: string
    expiryAlert?: string
  }>
}

export default async function BatchesPage({ params, searchParams }: BatchesPageProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params
  const queryParams = await searchParams
  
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

  // Check if user can view batches
  if (!canViewBatches(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = canManageBatches(session.user.role)

  // Fetch batches
  const page = parseInt(queryParams.page || '1')
  const limit = 20
  const skip = (page - 1) * limit

  const where: any = {
    pharmacyId: session.user.pharmacyId
  }

  if (queryParams.medicationId) {
    where.medicationId = queryParams.medicationId
  }

  if (queryParams.expiryAlert) {
    where.expiryAlert = queryParams.expiryAlert
  }

  const [batches, total, medications] = await Promise.all([
    prisma.medicationBatch.findMany({
      where,
      skip,
      take: limit,
      include: {
        medication: {
          select: {
            id: true,
            name: true,
            sku: true,
            form: true,
            strength: true
          }
        },
        expiryAlerts: {
          where: { isResolved: false },
          take: 1
        }
      },
      orderBy: { expiryDate: 'asc' }
    }),
    prisma.medicationBatch.count({ where }),
    prisma.medication.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      select: {
        id: true,
        name: true,
        sku: true
      },
      orderBy: { name: 'asc' }
    })
  ])

  return (
    <BatchesList
      initialBatches={batches.map(b => ({
        ...b,
        costPrice: Number(b.costPrice),
        sellingPrice: Number(b.sellingPrice)
      }))}
      initialTotal={total}
      initialPage={page}
      initialLimit={limit}
      initialMedicationId={queryParams.medicationId || ''}
      initialExpiryAlert={queryParams.expiryAlert || ''}
      medications={medications}
      canManage={canManage}
    />
  )
}

