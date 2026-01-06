import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canManagePurchaseOrders } from '@/lib/permissions'
import { z } from 'zod'
import { OrderStatus, TransactionType } from '@prisma/client'
import { differenceInDays } from 'date-fns'

const receiveSchema = z.object({
  items: z.array(z.object({
    itemId: z.string().min(1, 'Item ID is required'),
    receivedQuantity: z.number().int().min(0, 'Received quantity must be non-negative'),
    batchNumber: z.string().optional(),
    expiryDate: z.string().optional(),
    manufactureDate: z.string().optional(),
  })),
})

function getExpiryAlertLevel(expiryDate: Date): 'CRITICAL' | 'WARNING' | 'NORMAL' | 'EXPIRED' {
  const daysUntilExpiry = differenceInDays(expiryDate, new Date())
  if (daysUntilExpiry < 0) return 'EXPIRED'
  if (daysUntilExpiry < 30) return 'CRITICAL'
  if (daysUntilExpiry < 90) return 'WARNING'
  return 'NORMAL'
}

// POST - Receive goods for a purchase order
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManagePurchaseOrders(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify order belongs to user's pharmacy and is in a receivable status
    const order = await prisma.purchaseOrder.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      },
      include: {
        items: {
          include: {
            medication: true
          }
        }
      }
    })

    if (!order) {
      return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 })
    }

    if (!['ORDERED', 'SHIPPED', 'PARTIALLY_DELIVERED'].includes(order.status)) {
      return NextResponse.json(
        { error: 'Purchase order must be ORDERED, SHIPPED, or PARTIALLY_DELIVERED to receive goods' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const data = receiveSchema.parse(body)

    // Process each received item
    let allItemsReceived = true
    let hasPartialDelivery = false

    for (const receivedItem of data.items) {
      const orderItem = order.items.find(item => item.id === receivedItem.itemId)
      if (!orderItem) {
        return NextResponse.json(
          { error: `Order item ${receivedItem.itemId} not found` },
          { status: 404 }
        )
      }

      if (receivedItem.receivedQuantity === 0) continue

      // Validate received quantity doesn't exceed ordered quantity
      const totalReceived = orderItem.receivedQuantity + receivedItem.receivedQuantity
      if (totalReceived > orderItem.quantity) {
        return NextResponse.json(
          { error: `Received quantity for ${orderItem.medication.name} exceeds ordered quantity` },
          { status: 400 }
        )
      }

      // Update received quantity
      await prisma.purchaseOrderItem.update({
        where: { id: receivedItem.itemId },
        data: {
          receivedQuantity: totalReceived,
          batchNumber: receivedItem.batchNumber || orderItem.batchNumber
        }
      })

      // Create batch if expiry date provided
      let batchId: string | null = null
      if (receivedItem.expiryDate) {
        const expiryDate = new Date(receivedItem.expiryDate)
        const alertLevel = getExpiryAlertLevel(expiryDate)
        const batchNumber = receivedItem.batchNumber || `BATCH-${orderItem.medication.sku}-${Date.now()}`

        // Check if batch already exists
        const existingBatch = await prisma.medicationBatch.findFirst({
          where: {
            medicationId: orderItem.medicationId,
            batchNumber,
            pharmacyId: session.user.pharmacyId
          }
        })

        if (existingBatch) {
          // Update existing batch
          const updated = await prisma.medicationBatch.update({
            where: { id: existingBatch.id },
            data: {
              quantity: existingBatch.quantity + receivedItem.receivedQuantity,
              currentStock: existingBatch.currentStock + receivedItem.receivedQuantity
            }
          })
          batchId = updated.id
        } else {
          // Get current stock for inventory log
          const batches = await prisma.medicationBatch.findMany({
            where: {
              medicationId: orderItem.medicationId,
              pharmacyId: session.user.pharmacyId
            }
          })
          const previousStock = batches.reduce((sum, b) => sum + b.currentStock, 0)

          // Create new batch
          const batch = await prisma.medicationBatch.create({
            data: {
              batchNumber,
              medicationId: orderItem.medicationId,
              pharmacyId: session.user.pharmacyId,
              expiryDate,
              manufactureDate: receivedItem.manufactureDate ? new Date(receivedItem.manufactureDate) : null,
              quantity: receivedItem.receivedQuantity,
              currentStock: receivedItem.receivedQuantity,
              costPrice: orderItem.unitCost,
              sellingPrice: orderItem.medication.sellingPrice,
              expiryAlert: alertLevel
            }
          })
          batchId = batch.id

          // Create expiry alert if needed
          if (alertLevel === 'CRITICAL' || alertLevel === 'WARNING' || alertLevel === 'EXPIRED') {
            await prisma.expiryAlert.create({
              data: {
                medicationId: orderItem.medicationId,
                batchId: batch.id,
                expiryDate,
                alertLevel,
                daysUntilExpiry: differenceInDays(expiryDate, new Date()),
                pharmacyId: session.user.pharmacyId
              }
            })
          }

          // Create inventory log
          await prisma.inventoryLog.create({
            data: {
              medicationId: orderItem.medicationId,
              batchId: batch.id,
              transactionType: TransactionType.PURCHASE,
              quantity: receivedItem.receivedQuantity,
              previousStock,
              newStock: previousStock + receivedItem.receivedQuantity,
              referenceType: 'purchaseOrder',
              referenceId: order.id,
              reason: `Received from purchase order ${order.orderNumber}`,
              pharmacyId: session.user.pharmacyId,
              performedById: session.user.id
            }
          })
        }
      } else {
        // Even without batch info, create inventory log
        const batches = await prisma.medicationBatch.findMany({
          where: {
            medicationId: orderItem.medicationId,
            pharmacyId: session.user.pharmacyId
          }
        })
        const previousStock = batches.reduce((sum, b) => sum + b.currentStock, 0)

        await prisma.inventoryLog.create({
          data: {
            medicationId: orderItem.medicationId,
            transactionType: TransactionType.PURCHASE,
            quantity: receivedItem.receivedQuantity,
            previousStock,
            newStock: previousStock + receivedItem.receivedQuantity,
            referenceType: 'purchaseOrder',
            referenceId: order.id,
            reason: `Received from purchase order ${order.orderNumber} (no batch info)`,
            pharmacyId: session.user.pharmacyId,
            performedById: session.user.id
          }
        })
      }

      // Check if all items are fully received
      if (totalReceived < orderItem.quantity) {
        allItemsReceived = false
        hasPartialDelivery = true
      }
    }

    // Update order status
    let newStatus: OrderStatus = order.status
    if (allItemsReceived) {
      newStatus = OrderStatus.DELIVERED
    } else if (hasPartialDelivery || order.status === OrderStatus.ORDERED) {
      newStatus = OrderStatus.PARTIALLY_DELIVERED
    }

    if (newStatus === OrderStatus.DELIVERED) {
      await prisma.purchaseOrder.update({
        where: { id },
        data: {
          status: newStatus,
          deliveredDate: new Date()
        }
      })
    } else if (newStatus !== order.status) {
      await prisma.purchaseOrder.update({
        where: { id },
        data: { status: newStatus }
      })
    }

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        resourceType: 'purchaseOrder',
        resourceId: order.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          orderNumber: order.orderNumber,
          action: 'receive',
          receivedItems: data.items.length
        }
      }
    })

    // Refresh order data
    const updatedOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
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

    return NextResponse.json({
      order: {
        ...updatedOrder!,
        totalAmount: Number(updatedOrder!.totalAmount),
        items: updatedOrder!.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      },
      message: allItemsReceived 
        ? 'All items received successfully' 
        : 'Items received (partial delivery)'
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error receiving purchase order:', error)
    return NextResponse.json(
      { error: 'Failed to receive purchase order' },
      { status: 500 }
    )
  }
}

