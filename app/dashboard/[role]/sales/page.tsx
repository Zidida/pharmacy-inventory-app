import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewSales } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import SalesList from '@/components/sales/SalesList'

interface SalesPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ page?: string; search?: string; customerId?: string; startDate?: string; endDate?: string }>
}

export default async function SalesPage({ params, searchParams }: SalesPageProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params
  const resolvedSearchParams = await searchParams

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

  if (!canViewSales(session.user.role)) {
    redirect(userDashboardPath)
  }

  // Fetch initial sales data and customers
  const page = parseInt(resolvedSearchParams.page || '1')
  const limit = 20
  const skip = (page - 1) * limit

  const where: any = {
    pharmacyId: session.user.pharmacyId,
  }

  if (resolvedSearchParams.search) {
    where.OR = [
      { invoiceNumber: { contains: resolvedSearchParams.search, mode: 'insensitive' } },
      { customer: { name: { contains: resolvedSearchParams.search, mode: 'insensitive' } } },
      { customer: { phone: { contains: resolvedSearchParams.search, mode: 'insensitive' } } },
    ]
  }

  if (resolvedSearchParams.customerId) {
    where.customerId = resolvedSearchParams.customerId
  }

  if (resolvedSearchParams.startDate || resolvedSearchParams.endDate) {
    where.saleDate = {}
    if (resolvedSearchParams.startDate) {
      where.saleDate.gte = new Date(resolvedSearchParams.startDate)
    }
    if (resolvedSearchParams.endDate) {
      where.saleDate.lte = new Date(resolvedSearchParams.endDate + 'T23:59:59.999Z')
    }
  }

  const [sales, total, customers] = await Promise.all([
    prisma.sale.findMany({
      where,
      skip,
      take: limit,
      orderBy: { saleDate: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            customerId: true,
          },
        },
        prescription: {
          select: {
            id: true,
            prescriptionNumber: true,
          },
        },
        items: {
          include: {
            medication: {
              select: {
                id: true,
                name: true,
                strength: true,
                form: true,
              },
            },
            batch: {
              select: {
                id: true,
                batchNumber: true,
                expiryDate: true,
              },
            },
          },
        },
        soldBy: {
          select: {
            id: true,
            name: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
    prisma.sale.count({ where }),
    prisma.customer.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      select: {
        id: true,
        name: true,
        phone: true,
        customerId: true,
      },
      orderBy: { name: 'asc' },
      take: 100,
    }),
  ])

  const salesData = {
    sales: sales.map(sale => ({
      ...sale,
      subtotal: Number(sale.subtotal),
      discount: Number(sale.discount),
      tax: Number(sale.tax),
      totalAmount: Number(sale.totalAmount),
      amountPaid: Number(sale.amountPaid),
      balanceDue: Number(sale.balanceDue),
      items: sale.items.map(item => ({
        ...item,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
      })),
    })),
    total,
    page,
    limit,
  }

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Sales History</h1>
      <SalesList
        initialSales={salesData.sales}
        initialTotal={salesData.total}
        initialPage={salesData.page}
        initialLimit={salesData.limit}
        initialSearch={resolvedSearchParams.search || ''}
        initialCustomerId={resolvedSearchParams.customerId || ''}
        initialStartDate={resolvedSearchParams.startDate || ''}
        initialEndDate={resolvedSearchParams.endDate || ''}
        customers={customers}
      />
    </div>
  )
}

