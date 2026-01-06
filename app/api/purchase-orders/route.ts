import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewPurchaseOrders, canManagePurchaseOrders } from '@/lib/permissions'
import { z } from 'zod'
import { OrderStatus } from '@prisma/client'

const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, 'Supplier is required'),
  items: z.array(z.object({
    medicationId: z.string().min(1, 'Medication is required'),
    quantity: z.number().int().positive('Quantity must be positive'),
    unitCost: z.number().positive('Unit cost must be positive'),
  })).min(1, 'At least one item is required'),
  expectedDate: z.string().optional(),
  notes: z.string().optional(),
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

// GET - List purchase orders with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewPurchaseOrders(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const status = searchParams.get('status') || ''
    const supplierId = searchParams.get('supplierId') || ''

    const skip = (page - 1) * limit

    const where: any = {
      pharmacyId: session.user.pharmacyId
    }

    if (status) {
      where.status = status
    }

    if (supplierId) {
      where.supplierId = supplierId
    }

    const [orders, total] = await Promise.all([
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
      prisma.purchaseOrder.count({ where })
    ])

    return NextResponse.json({
      orders: orders.map(order => ({
        ...order,
        totalAmount: Number(order.totalAmount),
        items: order.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Error fetching purchase orders:', error)
    return NextResponse.json(
      { error: 'Failed to fetch purchase orders' },
      { status: 500 }
    )
  }
}

// POST - Create new purchase order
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
    const data = purchaseOrderSchema.parse(body)

    // Verify supplier belongs to user's pharmacy
    const supplier = await prisma.supplier.findFirst({
      where: {
        id: data.supplierId,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!supplier) {
      return NextResponse.json({ error: 'Supplier not found' }, { status: 404 })
    }

    // Verify all medications belong to user's pharmacy
    const medicationIds = data.items.map(item => item.medicationId)
    const medications = await prisma.medication.findMany({
      where: {
        id: { in: medicationIds },
        pharmacyId: session.user.pharmacyId
      }
    })

    if (medications.length !== medicationIds.length) {
      return NextResponse.json({ error: 'One or more medications not found' }, { status: 404 })
    }

    // Calculate total amount
    const totalAmount = data.items.reduce((sum, item) => {
      return sum + (item.quantity * item.unitCost)
    }, 0)

    // Generate order number
    const orderNumber = await generateOrderNumber(session.user.pharmacyId)

    // Create purchase order with items
    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        orderNumber,
        supplierId: data.supplierId,
        pharmacyId: session.user.pharmacyId,
        orderedById: session.user.id,
        totalAmount,
        status: OrderStatus.DRAFT,
        expectedDate: data.expectedDate ? new Date(data.expectedDate) : null,
        notes: data.notes || null,
        items: {
          create: data.items.map(item => ({
            medicationId: item.medicationId,
            quantity: item.quantity,
            unitCost: item.unitCost,
            totalCost: item.quantity * item.unitCost,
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
          supplierId: data.supplierId,
          totalAmount
        }
      }
    })

    return NextResponse.json({
      order: {
        ...purchaseOrder,
        totalAmount: Number(purchaseOrder.totalAmount),
        items: purchaseOrder.items.map(item => ({
          ...item,
          unitCost: Number(item.unitCost),
          totalCost: Number(item.totalCost)
        }))
      }
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error creating purchase order:', error)
    return NextResponse.json(
      { error: 'Failed to create purchase order' },
      { status: 500 }
    )
  }
}

