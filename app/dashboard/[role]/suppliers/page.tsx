import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewSuppliers } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import SuppliersList from '@/components/suppliers/SuppliersList'

interface SuppliersPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ 
    page?: string
    search?: string
    isActive?: string
  }>
}

export default async function SuppliersPage({ params, searchParams }: SuppliersPageProps) {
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

  // Check if user can view suppliers
  if (!canViewSuppliers(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = await import('@/lib/permissions').then(m => m.canManageSuppliers(session.user.role))

  // Fetch suppliers
  const page = parseInt(queryParams.page || '1')
  const limit = 20
  const skip = (page - 1) * limit

  const where: any = {
    pharmacyId: session.user.pharmacyId
  }

  if (queryParams.search) {
    where.OR = [
      { name: { contains: queryParams.search, mode: 'insensitive' } },
      { email: { contains: queryParams.search, mode: 'insensitive' } },
      { phone: { contains: queryParams.search, mode: 'insensitive' } },
      { contactPerson: { contains: queryParams.search, mode: 'insensitive' } },
    ]
  }

  if (queryParams.isActive !== null && queryParams.isActive !== undefined) {
    where.isActive = queryParams.isActive === 'true'
  }

  const [suppliers, total, countries] = await Promise.all([
    prisma.supplier.findMany({
      where,
      skip,
      take: limit,
      include: {
        country: {
          select: { id: true, name: true }
        },
        region: {
          select: { id: true, name: true }
        },
        district: {
          select: { id: true, name: true }
        },
        _count: {
          select: {
            medications: true,
            purchaseOrders: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.supplier.count({ where }),
    prisma.country.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    })
  ])

  return (
    <SuppliersList
      initialSuppliers={suppliers.map(s => ({
        ...s,
        rating: s.rating ? Number(s.rating) : null
      }))}
      initialTotal={total}
      initialPage={page}
      initialLimit={limit}
      initialSearch={queryParams.search || ''}
      initialIsActive={queryParams.isActive || ''}
      countries={countries}
      canManage={canManage}
    />
  )
}

