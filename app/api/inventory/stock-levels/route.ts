import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewInventory } from '@/lib/permissions'

// GET - Get current stock levels
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewInventory(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const medicationId = searchParams.get('medicationId') || ''
    const lowStockOnly = searchParams.get('lowStockOnly') === 'true'

    // Get all medications for this pharmacy
    const where: any = {
      pharmacyId: session.user.pharmacyId
    }

    if (medicationId) {
      where.id = medicationId
    }

    if (lowStockOnly) {
      // Will filter after calculating stock
    }

    const medications = await prisma.medication.findMany({
      where,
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

    // Calculate stock levels for each medication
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
    const filteredLevels = lowStockOnly
      ? stockLevels.filter(level => level.stock.isLowStock || level.stock.isOutOfStock)
      : stockLevels

    return NextResponse.json({
      stockLevels: filteredLevels,
      summary: {
        total: stockLevels.length,
        lowStock: stockLevels.filter(l => l.stock.isLowStock).length,
        outOfStock: stockLevels.filter(l => l.stock.isOutOfStock).length,
        inStock: stockLevels.filter(l => !l.stock.isLowStock && !l.stock.isOutOfStock).length
      }
    })
  } catch (error) {
    console.error('Error fetching stock levels:', error)
    return NextResponse.json(
      { error: 'Failed to fetch stock levels' },
      { status: 500 }
    )
  }
}

