import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewSuppliers, canManageSuppliers } from '@/lib/permissions'
import { z } from 'zod'

const supplierSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  contactPerson: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(1, 'Phone is required'),
  address: z.string().optional(),
  countryId: z.string().min(1, 'Country is required'),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  city: z.string().optional(),
  taxId: z.string().optional(),
  paymentTerms: z.string().default('NET_30'),
  specialties: z.array(z.string()).default([]),
  rating: z.number().min(1).max(5).optional(),
  deliveryTime: z.number().int().positive().optional(),
})

// GET - List suppliers with pagination and filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewSuppliers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const isActive = searchParams.get('isActive')

    const skip = (page - 1) * limit

    const where: any = {
      pharmacyId: session.user.pharmacyId
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { contactPerson: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true'
    }

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        skip,
        take: limit,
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
          _count: {
            select: {
              medications: true,
              purchaseOrders: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.supplier.count({ where })
    ])

    return NextResponse.json({
      suppliers: suppliers.map(s => ({
        ...s,
        rating: s.rating ? Number(s.rating) : null
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Error fetching suppliers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch suppliers' },
      { status: 500 }
    )
  }
}

// POST - Create new supplier
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageSuppliers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = supplierSchema.parse(body)

    // Clean empty email
    const cleanData = {
      ...data,
      email: data.email === '' ? null : data.email,
      regionId: data.regionId || null,
      districtId: data.districtId || null,
    }

    const supplier = await prisma.supplier.create({
      data: {
        ...cleanData,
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
        }
      }
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'CREATE',
        resourceType: 'supplier',
        resourceId: supplier.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          name: supplier.name,
          phone: supplier.phone
        }
      }
    })

    return NextResponse.json({
      supplier: {
        ...supplier,
        rating: supplier.rating ? Number(supplier.rating) : null
      }
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error creating supplier:', error)
    return NextResponse.json(
      { error: 'Failed to create supplier' },
      { status: 500 }
    )
  }
}

