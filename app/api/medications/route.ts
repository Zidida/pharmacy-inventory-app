import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { requireRole } from '@/lib/auth'
import { canViewMedications, canManageMedications } from '@/lib/permissions'
import { z } from 'zod'

// Validation schemas
const medicationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  genericName: z.string().optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
  medicationType: z.enum(['PRESCRIPTION', 'OVER_THE_COUNTER', 'CONTROLLED_SUBSTANCE', 'MEDICAL_SUPPLY', 'VACCINE', 'DIAGNOSTIC']),
  category: z.string().min(1, 'Category is required'),
  therapeuticClass: z.string().min(1, 'Therapeutic class is required'),
  form: z.string().min(1, 'Form is required'),
  strength: z.string().min(1, 'Strength is required'),
  ndcCode: z.string().optional(),
  requiresPrescription: z.boolean().default(true),
  costPrice: z.number().positive('Cost price must be positive'),
  sellingPrice: z.number().positive('Selling price must be positive'),
  sku: z.string().min(1, 'SKU is required'),
  barcode: z.string().optional(),
  minStockLevel: z.number().int().min(0),
  maxStockLevel: z.number().int().min(0),
  reorderPoint: z.number().int().min(0),
  supplierId: z.string().optional(),
})

// GET - List medications with pagination and filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user can view medications
    if (!canViewMedications(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const category = searchParams.get('category') || ''
    const medicationType = searchParams.get('medicationType') || ''
    const status = searchParams.get('status') || ''

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {
      pharmacyId: session.user.pharmacyId
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { genericName: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (category) {
      where.category = category
    }

    if (medicationType) {
      where.medicationType = medicationType
    }

    if (status) {
      where.status = status
    }

    // Get medications with related data
    const [medications, total] = await Promise.all([
      prisma.medication.findMany({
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
          batches: {
            select: {
              id: true,
              currentStock: true,
              expiryDate: true,
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.medication.count({ where })
    ])

    // Calculate total stock from batches
    const medicationsWithStock = medications.map(med => {
      const totalStock = med.batches.reduce((sum, batch) => sum + batch.currentStock, 0)
      return {
        ...med,
        totalStock,
        costPrice: Number(med.costPrice),
        sellingPrice: Number(med.sellingPrice)
      }
    })

    return NextResponse.json({
      medications: medicationsWithStock,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Error fetching medications:', error)
    return NextResponse.json(
      { error: 'Failed to fetch medications' },
      { status: 500 }
    )
  }
}

// POST - Create new medication
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user can manage medications
    if (!canManageMedications(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = medicationSchema.parse(body)

    // Check if SKU already exists for this pharmacy
    const existingMedication = await prisma.medication.findUnique({
      where: { sku: data.sku }
    })

    if (existingMedication) {
      return NextResponse.json(
        { error: 'SKU already exists' },
        { status: 400 }
      )
    }

    // Create medication
    const medication = await prisma.medication.create({
      data: {
        ...data,
        pharmacyId: session.user.pharmacyId
      },
      include: {
        supplier: {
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
        resourceType: 'medication',
        resourceId: medication.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          name: medication.name,
          sku: medication.sku
        }
      }
    })

    return NextResponse.json({
      medication: {
        ...medication,
        costPrice: Number(medication.costPrice),
        sellingPrice: Number(medication.sellingPrice)
      }
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error creating medication:', error)
    return NextResponse.json(
      { error: 'Failed to create medication' },
      { status: 500 }
    )
  }
}

