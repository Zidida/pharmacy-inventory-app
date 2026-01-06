import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canManagePurchaseOrders } from '@/lib/permissions'
import { getReorderSuggestions, groupSuggestionsBySupplier } from '@/lib/inventory/reorder'
import { z } from 'zod'
import { OrderStatus } from '@prisma/client'

const generatePOsSchema = z.object({
  supplierIds: z.array(z.string()).optional(), // If provided, only generate for these suppliers
  medicationIds: z.array(z.string()).optional(), // If provided, only generate for these medications
})

// Helper to generate order number
async function generateOrderNumber(pharmacyId: string): Promise<string> {
  const year = new Date().getFullYear()
  const count = await prisma.purchaseOrder.count({
    where: {
      pharmacyId,
      orderNumber: {
        startsWith: `PO-${year}-`
      }
    }
  })
  return `PO-${year}-${String(count + 1).padStart(4, '0')}`
}

// POST - Generate purchase orders from reorder suggestions
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManagePurchaseOrders(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = generatePOsSchema.parse(body)

    // Get reorder suggestions
    let suggestions = await getReorderSuggestions(session.user.pharmacyId)

    // Filter suggestions if medicationIds provided
    if (data.medicationIds && data.medicationIds.length > 0) {
      suggestions = suggestions.filter(s => data.medicationIds!.includes(s.medicationId))
    }

    // Filter out items without suppliers
    suggestions = suggestions.filter(s => s.supplierId !== null)

    // Group by supplier
    const grouped = groupSuggestionsBySupplier(suggestions)

    // Filter by supplierIds if provided
    const suppliersToProcess = data.supplierIds && data.supplierIds.length > 0
      ? Array.from(grouped.keys()).filter(key => data.supplierIds!.includes(key))
      : Array.from(grouped.keys())

    if (suppliersToProcess.length === 0) {
      return NextResponse.json(
        { error: 'No valid suggestions found for the selected suppliers' },
        { status: 400 }
      )
    }

    const createdOrders = []

    // Create purchase orders for each supplier
    for (const supplierKey of suppliersToProcess) {
      const supplierSuggestions = grouped.get(supplierKey) || []
      
      if (supplierSuggestions.length === 0) continue

      const supplierId = supplierKey === 'NO_SUPPLIER' ? null : supplierKey
      
      if (!supplierId) continue // Skip items without suppliers

      // Verify supplier exists
      const supplier = await prisma.supplier.findFirst({
        where: {
          id: supplierId,
          pharmacyId: session.user.pharmacyId,
          isActive: true
        }
      })

      if (!supplier) {
        console.warn(`Supplier ${supplierId} not found, skipping`)
        continue
      }

      // Calculate total amount
      const totalAmount = supplierSuggestions.reduce((sum, s) => sum + s.estimatedCost, 0)

      // Generate order number
      const orderNumber = await generateOrderNumber(session.user.pharmacyId)

      // Create purchase order
      const purchaseOrder = await prisma.purchaseOrder.create({
        data: {
          orderNumber,
          supplierId,
          pharmacyId: session.user.pharmacyId,
          orderedById: session.user.id,
          totalAmount,
          status: OrderStatus.DRAFT,
          items: {
            create: supplierSuggestions.map(suggestion => ({
              medicationId: suggestion.medicationId,
              quantity: suggestion.suggestedQuantity,
              unitCost: suggestion.costPrice,
              totalCost: suggestion.estimatedCost,
              receivedQuantity: 0
            }))
          }
        },
        include: {
          supplier: {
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
          }
        }
      })

      // Create audit log
      await prisma.auditLog.create({
        data: {
          action: 'CREATE',
          resourceType: 'purchaseOrder',
          resourceId: purchaseOrder.id,
          userId: session.user.id,
          pharmacyId: session.user.pharmacyId,
          details: {
            orderNumber: purchaseOrder.orderNumber,
            source: 'auto-reorder',
            supplierId,
            itemsCount: supplierSuggestions.length
          }
        }
      })

      createdOrders.push({
        ...purchaseOrder,
        totalAmount: Number(purchaseOrder.totalAmount),
        items: purchaseOrder.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      })
    }

    return NextResponse.json({
      message: `Successfully created ${createdOrders.length} purchase order(s)`,
      orders: createdOrders
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error generating purchase orders:', error)
    return NextResponse.json(
      { error: 'Failed to generate purchase orders' },
      { status: 500 }
    )
  }
}

