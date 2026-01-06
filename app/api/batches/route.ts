import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewBatches, canManageBatches } from '@/lib/permissions'
import { z } from 'zod'
import { differenceInDays, parseISO } from 'date-fns'

const batchSchema = z.object({
  batchNumber: z.string().min(1, 'Batch number is required'),
  medicationId: z.string().min(1, 'Medication ID is required'),
  expiryDate: z.string().refine((date) => {
    const parsed = parseISO(date)
    return !isNaN(parsed.getTime()) && parsed > new Date()
  }, 'Expiry date must be a valid future date'),
  manufactureDate: z.string().optional(),
  quantity: z.number().int().positive('Quantity must be positive'),
  costPrice: z.number().positive('Cost price must be positive'),
  sellingPrice: z.number().positive('Selling price must be positive'),
})

// Helper to calculate expiry alert level
function getExpiryAlertLevel(expiryDate: Date): 'CRITICAL' | 'WARNING' | 'NORMAL' | 'EXPIRED' {
  const daysUntilExpiry = differenceInDays(expiryDate, new Date())
  
  if (daysUntilExpiry < 0) return 'EXPIRED'
  if (daysUntilExpiry < 30) return 'CRITICAL'
  if (daysUntilExpiry < 90) return 'WARNING'
  return 'NORMAL'
}

// GET - List batches with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewBatches(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const medicationId = searchParams.get('medicationId') || ''
    const expiryAlert = searchParams.get('expiryAlert') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    const where: any = {
      pharmacyId: session.user.pharmacyId
    }

    if (medicationId) {
      where.medicationId = medicationId
    }

    if (expiryAlert) {
      where.expiryAlert = expiryAlert
    }

    const [batches, total] = await Promise.all([
      prisma.medicationBatch.findMany({
        where,
        skip,
        take: limit,
        include: {
          medication: {
            select: {
              id: true,
              name: true,
              sku: true,
              form: true,
              strength: true
            }
          },
          expiryAlerts: {
            where: { isResolved: false },
            take: 1
          }
        },
        orderBy: { expiryDate: 'asc' }
      }),
      prisma.medicationBatch.count({ where })
    ])

    // Calculate days until expiry and update alert levels
    const batchesWithExpiry = batches.map(batch => {
      const daysUntilExpiry = differenceInDays(batch.expiryDate, new Date())
      const alertLevel = getExpiryAlertLevel(batch.expiryDate)
      
      // Update alert level if different
      if (batch.expiryAlert !== alertLevel) {
        prisma.medicationBatch.update({
          where: { id: batch.id },
          data: { expiryAlert: alertLevel }
        }).catch(console.error)
      }

      return {
        ...batch,
        daysUntilExpiry,
        expiryAlert: alertLevel,
        costPrice: Number(batch.costPrice),
        sellingPrice: Number(batch.sellingPrice)
      }
    })

    return NextResponse.json({
      batches: batchesWithExpiry,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Error fetching batches:', error)
    return NextResponse.json(
      { error: 'Failed to fetch batches' },
      { status: 500 }
    )
  }
}

// POST - Create new batch
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageBatches(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = batchSchema.parse(body)

    // Verify medication belongs to user's pharmacy
    const medication = await prisma.medication.findFirst({
      where: {
        id: data.medicationId,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!medication) {
      return NextResponse.json({ error: 'Medication not found' }, { status: 404 })
    }

    // Check if batch number already exists for this medication
    const existingBatch = await prisma.medicationBatch.findFirst({
      where: {
        medicationId: data.medicationId,
        batchNumber: data.batchNumber
      }
    })

    if (existingBatch) {
      return NextResponse.json(
        { error: 'Batch number already exists for this medication' },
        { status: 400 }
      )
    }

    const expiryDate = parseISO(data.expiryDate)
    const alertLevel = getExpiryAlertLevel(expiryDate)

    // Create batch
    const batch = await prisma.medicationBatch.create({
      data: {
        batchNumber: data.batchNumber,
        medicationId: data.medicationId,
        expiryDate,
        manufactureDate: data.manufactureDate ? parseISO(data.manufactureDate) : null,
        quantity: data.quantity,
        currentStock: data.quantity,
        costPrice: data.costPrice,
        sellingPrice: data.sellingPrice,
        expiryAlert: alertLevel,
        pharmacyId: session.user.pharmacyId
      },
      include: {
        medication: {
          select: {
            id: true,
            name: true,
            sku: true
          }
        }
      }
    })

    // Create inventory log entry
    await prisma.inventoryLog.create({
      data: {
        medicationId: data.medicationId,
        batchId: batch.id,
        transactionType: 'PURCHASE',
        quantity: data.quantity,
        previousStock: 0,
        newStock: data.quantity,
        referenceType: 'batch',
        referenceId: batch.id,
        reason: 'New batch created',
        pharmacyId: session.user.pharmacyId,
        performedById: session.user.id
      }
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'CREATE',
        resourceType: 'medicationBatch',
        resourceId: batch.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          batchNumber: batch.batchNumber,
          medicationId: data.medicationId,
          quantity: data.quantity
        }
      }
    })

    // Create expiry alert if needed
    if (alertLevel === 'CRITICAL' || alertLevel === 'WARNING' || alertLevel === 'EXPIRED') {
      await prisma.expiryAlert.create({
        data: {
          medicationId: data.medicationId,
          batchId: batch.id,
          expiryDate,
          alertLevel,
          daysUntilExpiry: differenceInDays(expiryDate, new Date()),
          pharmacyId: session.user.pharmacyId
        }
      })
    }

    return NextResponse.json({
      batch: {
        ...batch,
        costPrice: Number(batch.costPrice),
        sellingPrice: Number(batch.sellingPrice)
      }
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error creating batch:', error)
    return NextResponse.json(
      { error: 'Failed to create batch' },
      { status: 500 }
    )
  }
}

