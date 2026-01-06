import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewMedications, canManageMedications } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import MedicationsList from '@/components/medications/MedicationsList'

interface MedicationsPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ page?: string; search?: string; category?: string; medicationType?: string; status?: string }>
}

export default async function MedicationsPage({ params, searchParams }: MedicationsPageProps) {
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

  // Check if user can view medications
  if (!canViewMedications(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = canManageMedications(session.user.role)

  // Fetch initial data
  const page = parseInt(queryParams.page || '1')
  const limit = 20
  const skip = (page - 1) * limit

  const where: any = {
    pharmacyId: session.user.pharmacyId
  }

  if (queryParams.search) {
    where.OR = [
      { name: { contains: queryParams.search, mode: 'insensitive' } },
      { genericName: { contains: queryParams.search, mode: 'insensitive' } },
      { sku: { contains: queryParams.search, mode: 'insensitive' } },
      { barcode: { contains: queryParams.search, mode: 'insensitive' } },
    ]
  }

  if (queryParams.category) {
    where.category = queryParams.category
  }

  if (queryParams.medicationType) {
    where.medicationType = queryParams.medicationType
  }

  if (queryParams.status) {
    where.status = queryParams.status
  }

  const [medications, total, categories, suppliers] = await Promise.all([
    prisma.medication.findMany({
      where,
      skip,
      take: limit,
      include: {
        supplier: {
          select: { id: true, name: true }
        },
        batches: {
          select: {
            currentStock: true,
            expiryDate: true,
          }
        },
        _count: {
          select: {
            batches: true,
            sales: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.medication.count({ where }),
    prisma.medication.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      select: { category: true },
      distinct: ['category']
    }).then(items => items.map(item => item.category)),
    canManage ? prisma.supplier.findMany({
      where: { pharmacyId: session.user.pharmacyId, isActive: true },
      select: { id: true, name: true }
    }) : []
  ])

  // Calculate total stock for each medication
  const medicationsWithStock = medications.map(med => {
    const totalStock = med.batches.reduce((sum, batch) => sum + batch.currentStock, 0)
    const isLowStock = totalStock <= med.minStockLevel
    return {
      ...med,
      totalStock,
      isLowStock,
      costPrice: Number(med.costPrice),
      sellingPrice: Number(med.sellingPrice)
    }
  })

  return (
    <MedicationsList
      initialMedications={medicationsWithStock}
      initialTotal={total}
      initialPage={page}
      initialLimit={limit}
      initialSearch={queryParams.search || ''}
      initialCategory={queryParams.category || ''}
      initialMedicationType={queryParams.medicationType || ''}
      initialStatus={queryParams.status || ''}
      categories={categories}
      suppliers={suppliers}
      canManage={canManage}
    />
  )
}

