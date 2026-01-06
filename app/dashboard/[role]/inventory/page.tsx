import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canViewInventory, canManageInventory } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import InventoryDashboard from '@/components/inventory/InventoryDashboard'

interface InventoryPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ 
    page?: string
    medicationId?: string
    transactionType?: string
    lowStockOnly?: string
  }>
}

export default async function InventoryPage({ params, searchParams }: InventoryPageProps) {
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

  // Check if user can view inventory
  if (!canViewInventory(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = canManageInventory(session.user.role)

  // Fetch dashboard data - use direct Prisma queries (same logic as API routes)
  const stats = await Promise.all([
    prisma.medication.count({ where: { pharmacyId: session.user.pharmacyId } }),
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
    prisma.inventoryLog.count({
      where: {
        pharmacyId: session.user.pharmacyId,
        createdAt: {
          gte: new Date(new Date().setDate(new Date().getDate() - 30))
        }
      }
    })
  ])

  // Get medications with batches (same logic as API)
  const medications = await prisma.medication.findMany({
    where: { pharmacyId: session.user.pharmacyId },
    include: {
      batches: {
        select: {
          id: true,
          currentStock: true,
          expiryDate: true,
          batchNumber: true,
          expiryAlert: true
        }
      },
      supplier: {
        select: {
          id: true,
          name: true
        }
      },
      _count: {
        select: {
          batches: true,
          sales: true
        }
      }
    },
    orderBy: { name: 'asc' }
  })

  // Calculate stock levels for each medication (same logic as API)
  const stockLevels = medications.map(med => {
    const totalStock = med.batches.reduce((sum, batch) => sum + batch.currentStock, 0)
    const isLowStock = totalStock <= med.minStockLevel
    const isOutOfStock = totalStock === 0
    const stockPercentage = med.maxStockLevel > 0 
      ? (totalStock / med.maxStockLevel) * 100 
      : 0

    return {
      medication: {
        id: med.id,
        name: med.name,
        sku: med.sku,
        category: med.category,
        form: med.form,
        strength: med.strength,
        costPrice: Number(med.costPrice),
        sellingPrice: Number(med.sellingPrice),
      },
      stock: {
        total: totalStock,
        min: med.minStockLevel,
        max: med.maxStockLevel,
        reorderPoint: med.reorderPoint,
        percentage: stockPercentage,
        isLowStock,
        isOutOfStock,
        status: isOutOfStock ? 'OUT_OF_STOCK' : isLowStock ? 'LOW_STOCK' : 'IN_STOCK'
      },
      batches: med.batches.length,
      supplier: med.supplier
    }
  })

  // Filter low stock if requested
  const filteredStockLevels = queryParams.lowStockOnly === 'true'
    ? stockLevels.filter(level => level.stock.isLowStock || level.stock.isOutOfStock)
    : stockLevels

  // Calculate summary
  const summary = {
    total: stockLevels.length,
    lowStock: stockLevels.filter(l => l.stock.isLowStock).length,
    outOfStock: stockLevels.filter(l => l.stock.isOutOfStock).length,
    inStock: stockLevels.filter(l => !l.stock.isLowStock && !l.stock.isOutOfStock).length
  }

  // Get recent inventory logs (same logic as API)
  const recentLogs = await prisma.inventoryLog.findMany({
    where: {
      pharmacyId: session.user.pharmacyId
    },
    include: {
      medication: {
        select: {
          id: true,
          name: true,
          sku: true
        }
      },
      batch: {
        select: {
          id: true,
          batchNumber: true
        }
      },
      performedBy: {
        select: {
          id: true,
          name: true,
          role: true
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    },
    take: 10
  })

  // Get medications for adjustment form
  const medicationsForForm = canManage ? await prisma.medication.findMany({
    where: { pharmacyId: session.user.pharmacyId },
    select: {
      id: true,
      name: true,
      sku: true,
      batches: {
        select: {
          id: true,
          batchNumber: true,
          currentStock: true
        },
        where: {
          currentStock: { gt: 0 }
        }
      }
    },
    orderBy: { name: 'asc' }
  }) : []

  return (
    <InventoryDashboard
      initialStockLevels={filteredStockLevels}
      initialSummary={summary}
      initialRecentLogs={recentLogs}
      initialStats={{
        totalMedications: stats[0],
        lowStockAlerts: stats[1],
        expiryAlerts: stats[2],
        transactionsLast30Days: stats[3]
      }}
      medications={medicationsForForm}
      canManage={canManage}
    />
  )
}

