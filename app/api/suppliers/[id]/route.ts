import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewSuppliers, canManageSuppliers } from '@/lib/permissions'
import { z } from 'zod'

const supplierUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  contactPerson: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(1).optional(),
  address: z.string().optional(),
  countryId: z.string().min(1).optional(),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  city: z.string().optional(),
  taxId: z.string().optional(),
  paymentTerms: z.string().optional(),
  specialties: z.array(z.string()).optional(),
  rating: z.number().min(1).max(5).optional(),
  deliveryTime: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
})

// GET - Get single supplier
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

    if (!canViewSuppliers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const supplier = await prisma.supplier.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      },
      include: {
        country: {
          select: {
            id: true,
            name: true
          }
        },
        region: {
          select: {
            id: true,
            name: true
          }
        },
        district: {
          select: {
            id: true,
            name: true
          }
        },
        medications: {
          select: {
            id: true,
            name: true,
            sku: true
          },
          take: 10
        },
        purchaseOrders: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            orderDate: true
          },
          orderBy: { orderDate: 'desc' },
          take: 10
        },
        _count: {
          select: {
            medications: true,
            purchaseOrders: true
          }
        }
      }
    })

    if (!supplier) {
      return NextResponse.json({ error: 'Supplier not found' }, { status: 404 })
    }

    return NextResponse.json({
      supplier: {
        ...supplier,
        rating: supplier.rating ? Number(supplier.rating) : null,
        purchaseOrders: supplier.purchaseOrders.map(po => ({
          ...po,
          totalAmount: Number(po.totalAmount)
        }))
      }
    })
  } catch (error) {
    console.error('Error fetching supplier:', error)
    return NextResponse.json(
      { error: 'Failed to fetch supplier' },
      { status: 500 }
    )
  }
}

// PUT - Update supplier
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

    if (!canManageSuppliers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify supplier belongs to user's pharmacy
    const existing = await prisma.supplier.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Supplier not found' }, { status: 404 })
    }

    const body = await request.json()
    const data = supplierUpdateSchema.parse(body)

    // Clean empty email
    const cleanData: any = { ...data }
    if (data.email === '') {
      cleanData.email = null
    }
    if (data.regionId !== undefined && data.regionId === '') {
      cleanData.regionId = null
    }
    if (data.districtId !== undefined && data.districtId === '') {
      cleanData.districtId = null
    }

    const supplier = await prisma.supplier.update({
      where: { id },
      data: cleanData,
      include: {
        country: {
          select: {
            id: true,
            name: true
          }
        },
        region: {
          select: {
            id: true,
            name: true
          }
        },
        district: {
          select: {
            id: true,
            name: true
          }
        }
      }
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        resourceType: 'supplier',
        resourceId: supplier.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          changes: data
        }
      }
    })

    return NextResponse.json({
      supplier: {
        ...supplier,
        rating: supplier.rating ? Number(supplier.rating) : null
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error updating supplier:', error)
    return NextResponse.json(
      { error: 'Failed to update supplier' },
      { status: 500 }
    )
  }
}

// DELETE - Soft delete supplier (mark as inactive)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageSuppliers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify supplier belongs to user's pharmacy
    const supplier = await prisma.supplier.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!supplier) {
      return NextResponse.json({ error: 'Supplier not found' }, { status: 404 })
    }

    // Check if supplier has active purchase orders
    const activeOrders = await prisma.purchaseOrder.count({
      where: {
        supplierId: id,
        status: {
          notIn: ['DELIVERED', 'CANCELLED']
        }
      }
    })

    if (activeOrders > 0) {
      return NextResponse.json(
        { error: 'Cannot delete supplier with active purchase orders. Mark as inactive instead.' },
        { status: 400 }
      )
    }

    // Soft delete by marking as inactive
    const deleted = await prisma.supplier.update({
      where: { id },
      data: { isActive: false }
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'DELETE',
        resourceType: 'supplier',
        resourceId: deleted.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          name: deleted.name
        }
      }
    })

    return NextResponse.json({ message: 'Supplier deleted successfully' })
  } catch (error) {
    console.error('Error deleting supplier:', error)
    return NextResponse.json(
      { error: 'Failed to delete supplier' },
      { status: 500 }
    )
  }
}

