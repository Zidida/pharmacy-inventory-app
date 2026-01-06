import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canManageInventory } from '@/lib/permissions'
import { z } from 'zod'
import { TransactionType } from '@prisma/client'

const adjustSchema = z.object({
  medicationId: z.string().min(1, 'Medication ID is required'),
  batchId: z.string().optional(),
  transactionType: z.enum(['ADJUSTMENT', 'TRANSFER', 'DAMAGE', 'RETURN']),
  quantity: z.number().int().refine(val => val !== 0, 'Quantity cannot be zero'),
  reason: z.string().min(1, 'Reason is required'),
  notes: z.string().optional(),
  branchId: z.string().optional(),
})

// POST - Manual inventory adjustment
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageInventory(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = adjustSchema.parse(body)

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

    // Get current stock
    let previousStock = 0
    let currentBatch = null

    if (data.batchId) {
      // Adjust specific batch
      currentBatch = await prisma.medicationBatch.findFirst({
        where: {
          id: data.batchId,
          medicationId: data.medicationId,
          pharmacyId: session.user.pharmacyId
        }
      })

      if (!currentBatch) {
        return NextResponse.json({ error: 'Batch not found' }, { status: 404 })
      }

      previousStock = currentBatch.currentStock
      const newStock = Math.max(0, previousStock + data.quantity)

      // Update batch stock
      await prisma.medicationBatch.update({
        where: { id: data.batchId },
        data: { currentStock: newStock }
      })
    } else {
      // Calculate total stock from all batches
      const batches = await prisma.medicationBatch.findMany({
        where: {
          medicationId: data.medicationId,
          pharmacyId: session.user.pharmacyId
        }
      })

      previousStock = batches.reduce((sum, batch) => sum + batch.currentStock, 0)
      
      // Apply adjustment to batches
      if (batches.length > 0) {
        if (data.quantity < 0) {
          // For negative adjustments, use FIFO (oldest expiry first)
          const sortedBatches = batches.sort((a, b) => 
            a.expiryDate.getTime() - b.expiryDate.getTime()
          )
          
          let remainingAdjustment = Math.abs(data.quantity)
          for (const batch of sortedBatches) {
            if (remainingAdjustment <= 0) break
            
            const adjustment = Math.min(batch.currentStock, remainingAdjustment)
            await prisma.medicationBatch.update({
              where: { id: batch.id },
              data: {
                currentStock: Math.max(0, batch.currentStock - adjustment)
              }
            })
            remainingAdjustment -= adjustment
          }
        } else {
          // For positive adjustments, add to first available batch or create new batch
          // For now, add to oldest batch (can be enhanced later)
          if (batches.length > 0) {
            const sortedBatches = batches.sort((a, b) => 
              a.expiryDate.getTime() - b.expiryDate.getTime()
            )
            await prisma.medicationBatch.update({
              where: { id: sortedBatches[0].id },
              data: {
                currentStock: sortedBatches[0].currentStock + data.quantity
              }
            })
          }
        }
      }
    }

    // Calculate new stock
    const newStock = Math.max(0, previousStock + data.quantity)

    // Create inventory log
    const inventoryLog = await prisma.inventoryLog.create({
      data: {
        medicationId: data.medicationId,
        batchId: data.batchId || null,
        transactionType: data.transactionType as TransactionType,
        quantity: data.quantity,
        previousStock,
        newStock,
        reason: data.reason,
        notes: data.notes || null,
        referenceType: 'adjustment',
        pharmacyId: session.user.pharmacyId,
        branchId: data.branchId || null,
        performedById: session.user.id
      },
      include: {
        medication: {
          select: {
            id: true,
            name: true,
            sku: true
          }
        },
        batch: data.batchId ? {
          select: {
            id: true,
            batchNumber: true
          }
        } : undefined
      }
    })

    // Update medication status if needed
    let newStatus = medication.status
    if (newStock === 0 && medication.status !== 'DISCONTINUED') {
      newStatus = 'OUT_OF_STOCK'
    } else if (newStock <= medication.minStockLevel && medication.status !== 'OUT_OF_STOCK' && medication.status !== 'DISCONTINUED') {
      newStatus = 'LOW_STOCK'
    } else if (newStock > medication.minStockLevel && medication.status === 'LOW_STOCK') {
      newStatus = 'IN_STOCK'
    }

    if (newStatus !== medication.status) {
      await prisma.medication.update({
        where: { id: data.medicationId },
        data: { status: newStatus as any }
      })
    }

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'ADJUST',
        resourceType: 'inventory',
        resourceId: inventoryLog.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          medicationId: data.medicationId,
          batchId: data.batchId,
          transactionType: data.transactionType,
          quantity: data.quantity,
          reason: data.reason
        }
      }
    })

    return NextResponse.json({
      inventoryLog,
      newStock,
      previousStock
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    console.error('Error adjusting inventory:', error)
    return NextResponse.json(
      { error: 'Failed to adjust inventory' },
      { status: 500 }
    )
  }
}

