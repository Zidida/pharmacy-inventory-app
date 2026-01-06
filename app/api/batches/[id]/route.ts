import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canManageBatches } from '@/lib/permissions'
import { z } from 'zod'
import { differenceInDays, parseISO } from 'date-fns'

const batchUpdateSchema = z.object({
  batchNumber: z.string().min(1).optional(),
  expiryDate: z.string().optional(),
  manufactureDate: z.string().optional(),
  quantity: z.number().int().positive().optional(),
  costPrice: z.number().positive().optional(),
  sellingPrice: z.number().positive().optional(),
  isQuarantined: z.boolean().optional(),
  quarantineReason: z.string().optional(),
})

function getExpiryAlertLevel(expiryDate: Date): 'CRITICAL' | 'WARNING' | 'NORMAL' | 'EXPIRED' {
  const daysUntilExpiry = differenceInDays(expiryDate, new Date())
  if (daysUntilExpiry < 0) return 'EXPIRED'
  if (daysUntilExpiry < 30) return 'CRITICAL'
  if (daysUntilExpiry < 90) return 'WARNING'
  return 'NORMAL'
}

// PUT - Update batch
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

    if (!canManageBatches(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify batch belongs to user's pharmacy
    const existing = await prisma.medicationBatch.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId
      }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Batch not found' }, { status: 404 })
    }

    const body = await request.json()
    const data = batchUpdateSchema.parse(body)

    const updateData: any = { ...data }
    
    // Handle expiry date update
    if (data.expiryDate) {
      const expiryDate = parseISO(data.expiryDate)
      const alertLevel = getExpiryAlertLevel(expiryDate)
      updateData.expiryDate = expiryDate
      updateData.expiryAlert = alertLevel
    }

    // Handle quantity update - adjust current stock proportionally
    if (data.quantity !== undefined && data.quantity !== existing.quantity) {
      const stockDifference = data.quantity - existing.quantity
      updateData.currentStock = Math.max(0, existing.currentStock + stockDifference)
    }

    if (data.manufactureDate) {
      updateData.manufactureDate = parseISO(data.manufactureDate)
    }

    const batch = await prisma.medicationBatch.update({
      where: { id },
      data: updateData,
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

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        resourceType: 'medicationBatch',
        resourceId: batch.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          batchNumber: batch.batchNumber,
          changes: data
        }
      }
    })

    return NextResponse.json({
      batch: {
        ...batch,
        costPrice: Number(batch.costPrice),
        sellingPrice: Number(batch.sellingPrice)
      }
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Error updating batch:', error)
    return NextResponse.json(
      { error: 'Failed to update batch' },
      { status: 500 }
    )
  }
}

