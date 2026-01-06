import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewCustomers, canManageCustomers } from '@/lib/permissions'
import { z } from 'zod'

const customerUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  countryId: z.string().optional(),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  city: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.string().optional(),
  allergies: z.array(z.string()).optional(),
  chronicConditions: z.array(z.string()).optional(),
  medicalNotes: z.string().optional(),
})

// GET - Get single customer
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

    if (!canViewCustomers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const customer = await prisma.customer.findFirst({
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
        sales: {
          select: {
            id: true,
            saleDate: true,
            totalAmount: true,
            paymentStatus: true
          },
          orderBy: { saleDate: 'desc' },
          take: 10
        },
        prescriptions: {
          select: {
            id: true,
            prescriptionDate: true,
            status: true
          },
          orderBy: { prescriptionDate: 'desc' },
          take: 10
        },
        _count: {
          select: {
            sales: true,
            prescriptions: true
          }
        }
      }
    })

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    return NextResponse.json({
      customer: {
        ...customer,
        totalSpent: Number(customer.totalSpent),
        sales: customer.sales.map(sale => ({
          ...sale,
          totalAmount: Number(sale.totalAmount)
        }))
      }
    })
  } catch (error) {
    console.error('Error fetching customer:', error)
    return NextResponse.json(
      { error: 'Failed to fetch customer' },
      { status: 500 }
    )
  }
}

// PUT - Update customer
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

    if (!canManageCustomers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify customer belongs to user's pharmacy
    const existing = await prisma.customer.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    const body = await request.json()
    const data = customerUpdateSchema.parse(body)

    // Clean empty values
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
    if (data.countryId !== undefined && data.countryId === '') {
      cleanData.countryId = null
    }
    if (data.dateOfBirth !== undefined && data.dateOfBirth) {
      cleanData.dateOfBirth = new Date(data.dateOfBirth)
    }

    const customer = await prisma.customer.update({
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
        resourceType: 'customer',
        resourceId: customer.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          customerId: customer.customerId,
          changes: data
        }
      }
    })

    return NextResponse.json({
      customer: {
        ...customer,
        totalSpent: Number(customer.totalSpent)
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error updating customer:', error)
    return NextResponse.json(
      { error: 'Failed to update customer' },
      { status: 500 }
    )
  }
}

// DELETE - Soft delete customer (cannot delete if has sales/prescriptions)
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

    if (!canManageCustomers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify customer belongs to user's pharmacy
    const customer = await prisma.customer.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      },
      include: {
        _count: {
          select: {
            sales: true,
            prescriptions: true
          }
        }
      }
    })

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
    }

    // Cannot delete customer with sales or prescriptions
    if (customer._count.sales > 0 || customer._count.prescriptions > 0) {
      return NextResponse.json(
        { error: 'Cannot delete customer with existing sales or prescriptions' },
        { status: 400 }
      )
    }

    await prisma.customer.delete({
      where: { id }
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'DELETE',
        resourceType: 'customer',
        resourceId: id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          customerId: customer.customerId,
          name: customer.name
        }
      }
    })

    return NextResponse.json({ message: 'Customer deleted successfully' })
  } catch (error) {
    console.error('Error deleting customer:', error)
    return NextResponse.json(
      { error: 'Failed to delete customer' },
      { status: 500 }
    )
  }
}

