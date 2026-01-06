import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewPurchaseOrders } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import PurchaseOrdersList from '@/components/purchase-orders/PurchaseOrdersList'

interface PurchaseOrdersPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ 
    page?: string
    status?: string
    supplierId?: string
  }>
}

export default async function PurchaseOrdersPage({ params, searchParams }: PurchaseOrdersPageProps) {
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

  // Check if user can view purchase orders
  if (!canViewPurchaseOrders(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = await import('@/lib/permissions').then(m => m.canManagePurchaseOrders(session.user.role))

  // Fetch purchase orders
  const page = parseInt(queryParams.page || '1')
  const limit = 20
  const skip = (page - 1) * limit

  const where: any = {
    pharmacyId: session.user.pharmacyId
  }

  if (queryParams.status) {
    where.status = queryParams.status
  }

  if (queryParams.supplierId) {
    where.supplierId = queryParams.supplierId
  }

  const [orders, total, suppliers] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      skip,
      take: limit,
      include: {
        supplier: {
          select: {
            id: true,
            name: true
          }
        },
        orderedBy: {
          select: {
            id: true,
            name: true
          }
        },
        items: {
          include: {
            medication: {
              select: {
                id: true,
                name: true,
                sku: true
              }
            }
          }
        },
        _count: {
          select: {
            items: true
          }
        }
      },
      orderBy: { orderDate: 'desc' }
    }),
    prisma.purchaseOrder.count({ where }),
    prisma.supplier.findMany({
      where: {
        pharmacyId: session.user.pharmacyId,
        isActive: true
      },
      select: {
        id: true,
        name: true
      },
      orderBy: { name: 'asc' }
    })
  ])

  return (
    <PurchaseOrdersList
      initialOrders={orders.map(o => ({
        ...o,
        totalAmount: Number(o.totalAmount),
        items: o.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      }))}
      initialTotal={total}
      initialPage={page}
      initialLimit={limit}
      initialStatus={queryParams.status || ''}
      initialSupplierId={queryParams.supplierId || ''}
      suppliers={suppliers}
      canManage={canManage}
    />
  )
}

