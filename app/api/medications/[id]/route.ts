import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canViewMedications, canManageMedications } from '@/lib/permissions'
import { z } from 'zod'

const medicationUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  genericName: z.string().optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
  medicationType: z.enum(['PRESCRIPTION', 'OVER_THE_COUNTER', 'CONTROLLED_SUBSTANCE', 'MEDICAL_SUPPLY', 'VACCINE', 'DIAGNOSTIC']).optional(),
  category: z.string().min(1).optional(),
  therapeuticClass: z.string().min(1).optional(),
  form: z.string().min(1).optional(),
  strength: z.string().min(1).optional(),
  ndcCode: z.string().optional(),
  requiresPrescription: z.boolean().optional(),
  costPrice: z.number().positive().optional(),
  sellingPrice: z.number().positive().optional(),
  barcode: z.string().optional(),
  minStockLevel: z.number().int().min(0).optional(),
  maxStockLevel: z.number().int().min(0).optional(),
  reorderPoint: z.number().int().min(0).optional(),
  status: z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'DISCONTINUED', 'QUARANTINED']).optional(),
  supplierId: z.string().optional(),
})

// GET - Get single medication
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

    if (!canViewMedications(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const medication = await prisma.medication.findFirst({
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
            phone: true
          }
        },
        batches: {
          orderBy: { expiryDate: 'asc' },
          include: {
            expiryAlerts: {
              where: { isResolved: false },
              take: 1
            }
          }
        },
        _count: {
          select: {
            batches: true,
            sales: true
          }
        }
      }
    })

    if (!medication) {
      return NextResponse.json({ error: 'Medication not found' }, { status: 404 })
    }

    // Calculate total stock
    const totalStock = medication.batches.reduce((sum, batch) => sum + batch.currentStock, 0)

    return NextResponse.json({
      medication: {
        ...medication,
        totalStock,
        costPrice: Number(medication.costPrice),
        sellingPrice: Number(medication.sellingPrice),
        batches: medication.batches.map(batch => ({
          ...batch,
          costPrice: Number(batch.costPrice),
          sellingPrice: Number(batch.sellingPrice)
        }))
      }
    })
  } catch (error) {
    console.error('Error fetching medication:', error)
    return NextResponse.json(
      { error: 'Failed to fetch medication' },
      { status: 500 }
    )
  }
}

// PUT - Update medication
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

    if (!canManageMedications(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify medication belongs to user's pharmacy
    const existing = await prisma.medication.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Medication not found' }, { status: 404 })
    }

    const body = await request.json()
    const data = medicationUpdateSchema.parse(body)

    // Get old values for audit log
    const oldValues = { ...existing }

    const medication = await prisma.medication.update({
      where: { id },
      data,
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
        action: 'UPDATE',
        resourceType: 'medication',
        resourceId: medication.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          old: oldValues,
          new: data
        }
      }
    })

    return NextResponse.json({
      medication: {
        ...medication,
        costPrice: Number(medication.costPrice),
        sellingPrice: Number(medication.sellingPrice)
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error updating medication:', error)
    return NextResponse.json(
      { error: 'Failed to update medication' },
      { status: 500 }
    )
  }
}

// DELETE - Soft delete medication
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

    if (!canManageMedications(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify medication belongs to user's pharmacy
    const medication = await prisma.medication.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!medication) {
      return NextResponse.json({ error: 'Medication not found' }, { status: 404 })
    }

    // Check if medication has active batches or sales
    const activeBatches = await prisma.medicationBatch.count({
      where: {
        medicationId: id,
        currentStock: { gt: 0 }
      }
    })

    if (activeBatches > 0) {
      return NextResponse.json(
        { error: 'Cannot delete medication with active stock. Mark as DISCONTINUED instead.' },
        { status: 400 }
      )
    }

    // Soft delete by marking as DISCONTINUED
    const deleted = await prisma.medication.update({
      where: { id },
      data: { status: 'DISCONTINUED' }
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'DELETE',
        resourceType: 'medication',
        resourceId: deleted.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          name: deleted.name,
          sku: deleted.sku
        }
      }
    })

    return NextResponse.json({ message: 'Medication deleted successfully' })
  } catch (error) {
    console.error('Error deleting medication:', error)
    return NextResponse.json(
      { error: 'Failed to delete medication' },
      { status: 500 }
    )
  }
}

