import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewCustomers } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import CustomersList from '@/components/customers/CustomersList'

interface CustomersPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ 
    page?: string
    search?: string
  }>
}

export default async function CustomersPage({ params, searchParams }: CustomersPageProps) {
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

  // Check if user can view customers
  if (!canViewCustomers(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = await import('@/lib/permissions').then(m => m.canManageCustomers(session.user.role))

  // Fetch customers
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
      { customerId: { contains: queryParams.search, mode: 'insensitive' } },
    ]
  }

  const [customers, total, countries] = await Promise.all([
    prisma.customer.findMany({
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
            sales: true,
            prescriptions: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.customer.count({ where }),
    prisma.country.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    })
  ])

  return (
    <CustomersList
      initialCustomers={customers.map(c => ({
        ...c,
        totalSpent: Number(c.totalSpent)
      }))}
      initialTotal={total}
      initialPage={page}
      initialLimit={limit}
      initialSearch={queryParams.search || ''}
      countries={countries}
      canManage={canManage}
    />
  )
}

