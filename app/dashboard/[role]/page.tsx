import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { UserRole } from '@prisma/client'

interface RoleDashboardPageProps {
  params: Promise<{ role: string }>
}

export default async function RoleDashboardPage({ params }: RoleDashboardPageProps) {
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

  // Fetch dashboard statistics
  const [
    medicationCount,
    saleCount,
    lowStockCount,
    expiryAlertCount,
    customerCount,
    supplierCount,
    recentSales
  ] = await Promise.all([
    prisma.medication.count({ 
      where: { pharmacyId: session.user.pharmacyId } 
    }),
    prisma.sale.count({ 
      where: { pharmacyId: session.user.pharmacyId } 
    }),
    prisma.lowStockAlert.count({ 
      where: { 
        pharmacyId: session.user.pharmacyId,
        isResolved: false 
      } 
    }),
    prisma.expiryAlert.count({
      where: {
        pharmacyId: session.user.pharmacyId,
        isResolved: false
      }
    }),
    prisma.customer.count({
      where: { pharmacyId: session.user.pharmacyId }
    }),
    prisma.supplier.count({
      where: { pharmacyId: session.user.pharmacyId }
    }),
    prisma.sale.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: true,
        soldBy: { select: { name: true } }
      }
    })
  ])

  // Calculate total revenue
  const totalRevenue = await prisma.sale.aggregate({
    where: { pharmacyId: session.user.pharmacyId },
    _sum: { totalAmount: true }
  })

  const roleDisplayName = {
    'ADMIN': 'Administrator',
    'OWNER': 'Owner',
    'PHARMACIST': 'Pharmacist',
    'TECHNICIAN': 'Technician',
    'INVENTORY_MANAGER': 'Inventory Manager'
  }[session.user.role] || 'User'

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          {roleDisplayName} Dashboard
        </h1>
        <p className="text-gray-600 mt-1">
          Overview of your pharmacy operations
        </p>
      </div>

      {/* Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Medications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-teal-600">
                {medicationCount}
              </span>
              <span className="text-sm text-gray-500">items</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Active inventory items
            </p>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-blue-600">
                {saleCount}
              </span>
              <span className="text-sm text-gray-500">transactions</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              All-time sales count
            </p>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-amber-600">
                {lowStockCount}
              </span>
              <span className="text-sm text-gray-500">alerts</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Requires attention
            </p>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Expiry Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-red-600">
                {expiryAlertCount}
              </span>
              <span className="text-sm text-gray-500">alerts</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Expiring soon
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-gray-900">
              {customerCount}
            </span>
            <p className="text-xs text-gray-500 mt-1">Registered patients</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Suppliers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-gray-900">
              {supplierCount}
            </span>
            <p className="text-xs text-gray-500 mt-1">Active suppliers</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold text-green-600">
              {totalRevenue._sum.totalAmount 
                ? `SLL ${Number(totalRevenue._sum.totalAmount).toLocaleString()}`
                : 'SLL 0'
              }
            </span>
            <p className="text-xs text-gray-500 mt-1">All-time revenue</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Sales */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Sales</CardTitle>
        </CardHeader>
        <CardContent>
          {recentSales.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Invoice
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Customer
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Amount
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Sold By
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentSales.map((sale) => (
                    <tr key={sale.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm font-medium text-gray-900">
                        {sale.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {sale.customer?.name || 'Walk-in Customer'}
                      </td>
                      <td className="py-3 px-4 text-sm font-medium text-green-600">
                        SLL {Number(sale.totalAmount).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {sale.soldBy.name}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500">
                        {new Date(sale.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-center text-gray-500 py-8">
              No sales records yet
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

