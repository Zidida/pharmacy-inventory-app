import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canProcessSales } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import POSInterface from '@/components/pos/POSInterface'

interface POSPageProps {
  params: Promise<{ role: string }>
}

export default async function POSPage({ params }: POSPageProps) {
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

  if (!canProcessSales(session.user.role)) {
    redirect(userDashboardPath)
  }

  // Fetch medications and customers for POS
  const [medications, customers] = await Promise.all([
    prisma.medication.findMany({
      where: {
        pharmacyId: session.user.pharmacyId,
        status: 'IN_STOCK',
      },
      select: {
        id: true,
        name: true,
        strength: true,
        form: true,
        sellingPrice: true,
        sku: true,
        barcode: true,
        batches: {
          where: {
            expiryDate: { gt: new Date() },
            quantity: { gt: 0 },
          },
          select: {
            id: true,
            batchNumber: true,
            quantity: true,
            expiryDate: true,
          },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.customer.findMany({
      where: { pharmacyId: session.user.pharmacyId },
      select: {
        id: true,
        name: true,
        phone: true,
        customerId: true,
      },
      orderBy: { name: 'asc' },
      take: 100, // Limit for performance
    }),
  ])

  // Calculate available stock for each medication
  const medicationsWithStock = medications.map(med => {
    const totalStock = med.batches.reduce((sum, batch) => sum + batch.quantity, 0)
    return {
      ...med,
      sellingPrice: Number(med.sellingPrice),
      stock: totalStock,
    }
  }).filter(med => med.stock > 0) // Only show medications with stock

  return (
    <div className="h-screen flex flex-col">
      <div className="p-6 border-b bg-white flex-shrink-0">
        <h1 className="text-3xl font-bold text-gray-900">Point of Sale</h1>
      </div>
      <div className="flex-1 overflow-hidden min-h-0">
        <POSInterface 
          medications={medicationsWithStock}
          customers={customers}
        />
      </div>
    </div>
  )
}

