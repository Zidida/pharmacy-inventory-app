import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewCustomers, canManageCustomers } from '@/lib/permissions'
import { z } from 'zod'

const customerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  countryId: z.string().optional(),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  city: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.string().optional(),
  allergies: z.array(z.string()).default([]),
  chronicConditions: z.array(z.string()).default([]),
  medicalNotes: z.string().optional(),
})

// Helper to generate customer ID
async function generateCustomerId(pharmacyId: string): Promise<string> {
  const count = await prisma.customer.count({
    where: { pharmacyId }
  })
  return `PAT-${String(count + 1).padStart(4, '0')}`
}

// GET - List customers with pagination and filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewCustomers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''

    const skip = (page - 1) * limit

    const where: any = {
      pharmacyId: session.user.pharmacyId
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { customerId: { contains: search, mode: 'insensitive' } },
      ]
    }

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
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
              sales: true,
              prescriptions: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.customer.count({ where })
    ])

    return NextResponse.json({
      customers: customers.map(c => ({
        ...c,
        totalSpent: Number(c.totalSpent)
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Error fetching customers:', error)
    return NextResponse.json(
      { error: 'Failed to fetch customers' },
      { status: 500 }
    )
  }
}

// POST - Create new customer
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageCustomers(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = customerSchema.parse(body)

    // Generate customer ID
    const customerId = await generateCustomerId(session.user.pharmacyId)

    // Clean empty values
    const cleanData: any = {
      ...data,
      customerId,
      email: data.email === '' ? null : data.email,
      countryId: data.countryId || null,
      regionId: data.regionId || null,
      districtId: data.districtId || null,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
    }

    const customer = await prisma.customer.create({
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
        resourceType: 'customer',
        resourceId: customer.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          customerId: customer.customerId,
          name: customer.name
        }
      }
    })

    return NextResponse.json({
      customer: {
        ...customer,
        totalSpent: Number(customer.totalSpent)
      }
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error creating customer:', error)
    return NextResponse.json(
      { error: 'Failed to create customer' },
      { status: 500 }
    )
  }
}

