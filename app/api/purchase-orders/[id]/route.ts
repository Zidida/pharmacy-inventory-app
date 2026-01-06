import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewPurchaseOrders, canManagePurchaseOrders } from '@/lib/permissions'
import { z } from 'zod'
import { OrderStatus } from '@prisma/client'

const updateStatusSchema = z.object({
  status: z.enum(['DRAFT', 'PENDING', 'APPROVED', 'ORDERED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'PARTIALLY_DELIVERED'])
})

// GET - Get single purchase order
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewPurchaseOrders(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const order = await prisma.purchaseOrder.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true
          }
        },
        orderedBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        items: {
          include: {
            medication: {
              select: {
                id: true,
                name: true,
                sku: true,
                form: true,
                strength: true
              }
            }
          }
        }
      }
    })

    if (!order) {
      return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 })
    }

    return NextResponse.json({
      order: {
        ...order,
        totalAmount: Number(order.totalAmount),
        items: order.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      }
    })
  } catch (error) {
    console.error('Error fetching purchase order:', error)
    return NextResponse.json(
      { error: 'Failed to fetch purchase order' },
      { status: 500 }
    )
  }
}

// PUT - Update purchase order status
export async function PUT(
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

    // Verify order belongs to user's pharmacy
    const existing = await prisma.purchaseOrder.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 })
    }

    const body = await request.json()
    const data = updateStatusSchema.parse(body)

    // Validate status transitions
    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      DRAFT: ['PENDING', 'CANCELLED'],
      PENDING: ['APPROVED', 'CANCELLED'],
      APPROVED: ['ORDERED', 'CANCELLED'],
      ORDERED: ['SHIPPED', 'CANCELLED'],
      SHIPPED: ['DELIVERED', 'PARTIALLY_DELIVERED'],
      PARTIALLY_DELIVERED: ['DELIVERED'],
      DELIVERED: [],
      CANCELLED: []
    }

    if (!validTransitions[existing.status as OrderStatus]?.includes(data.status as OrderStatus)) {
      return NextResponse.json(
        { error: `Invalid status transition from ${existing.status} to ${data.status}` },
        { status: 400 }
      )
    }

    const updateData: any = {
      status: data.status as OrderStatus
    }

    // Set delivered date if status is DELIVERED
    if (data.status === 'DELIVERED' && !existing.deliveredDate) {
      updateData.deliveredDate = new Date()
    }

    const order = await prisma.purchaseOrder.update({
      where: { id },
      data: updateData,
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
        action: 'UPDATE',
        resourceType: 'purchaseOrder',
        resourceId: order.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          orderNumber: order.orderNumber,
          oldStatus: existing.status,
          newStatus: data.status
        }
      }
    })

    return NextResponse.json({
      order: {
        ...order,
        totalAmount: Number(order.totalAmount),
        items: order.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error updating purchase order:', error)
    return NextResponse.json(
      { error: 'Failed to update purchase order' },
      { status: 500 }
    )
  }
}

