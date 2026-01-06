import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canProcessSales, canViewSales, SALES_PROCESS_ROLES, SALES_VIEW_ROLES } from '@/lib/permissions'
import { requireRole } from '@/lib/auth'
import { z } from 'zod'

const saleItemSchema = z.object({
  medicationId: z.string().min(1, 'Medication is required'),
  batchId: z.string().optional(),
  quantity: z.number().int().positive('Quantity must be positive'),
  unitPrice: z.number().positive('Unit price must be positive'),
})

const saleSchema = z.object({
  customerId: z.string().optional(),
  prescriptionId: z.string().optional(),
  items: z.array(saleItemSchema).min(1, 'At least one item is required'),
  subtotal: z.number().nonnegative(),
  discount: z.number().nonnegative().default(0),
  tax: z.number().nonnegative().default(0),
  totalAmount: z.number().positive('Total amount must be positive'),
  paymentMethod: z.enum(['CASH', 'MOBILE_MONEY', 'CARD', 'INSURANCE']).default('CASH'),
  notes: z.string().optional(),
})

// GET - List sales with pagination and filters
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewSales(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const skip = (page - 1) * limit
    const search = searchParams.get('search') || ''
    const customerId = searchParams.get('customerId') || ''
    const startDate = searchParams.get('startDate') || ''
    const endDate = searchParams.get('endDate') || ''

    const where: any = {
      pharmacyId: session.user.pharmacyId,
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { customer: { phone: { contains: search, mode: 'insensitive' } } },
      ]
    }

    if (customerId) {
      where.customerId = customerId
    }

    if (startDate || endDate) {
      where.saleDate = {}
      if (startDate) {
        where.saleDate.gte = new Date(startDate)
      }
      if (endDate) {
        where.saleDate.lte = new Date(endDate + 'T23:59:59.999Z')
      }
    }

    const [sales, total] = await prisma.$transaction([
      prisma.sale.findMany({
        where,
        skip,
        take: limit,
        orderBy: { saleDate: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              customerId: true,
            },
          },
          prescription: {
            select: {
              id: true,
              prescriptionNumber: true,
            },
          },
          items: {
            include: {
              medication: {
                select: {
                  id: true,
                  name: true,
                  strength: true,
                  form: true,
                },
              },
              batch: {
                select: {
                  id: true,
                  batchNumber: true,
                  expiryDate: true,
                },
              },
            },
          },
          soldBy: {
            select: {
              id: true,
              name: true,
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.sale.count({ where }),
    ])

    return NextResponse.json({
      sales: sales.map(sale => ({
        ...sale,
        subtotal: Number(sale.subtotal),
        discount: Number(sale.discount),
        tax: Number(sale.tax),
        totalAmount: Number(sale.totalAmount),
        amountPaid: Number(sale.amountPaid),
        balanceDue: Number(sale.balanceDue),
        items: sale.items.map(item => ({
          ...item,
          unitPrice: Number(item.unitPrice),
          totalPrice: Number(item.totalPrice),
        })),
      })),
      total,
      page,
      limit,
    })
  } catch (error) {
    console.error('Error fetching sales:', error)
    return NextResponse.json(
      { error: 'Failed to fetch sales' },
      { status: 500 }
    )
  }
}

// POST - Create new sale (POS transaction)
export async function POST(request: NextRequest) {
  try {
    const user = await requireRole(SALES_PROCESS_ROLES)
    const body = await request.json()
    const data = saleSchema.parse(body)

    // Validate stock availability for each item
    for (const item of data.items) {
      const medication = await prisma.medication.findUnique({
        where: { id: item.medicationId },
        include: {
          batches: {
            where: {
              expiryDate: { gt: new Date() },
              quantity: { gt: 0 },
            },
            orderBy: { expiryDate: 'asc' }, // FIFO
          },
        },
      })

      if (!medication) {
        return NextResponse.json(
          { error: `Medication ${item.medicationId} not found` },
          { status: 404 }
        )
      }

      // Calculate available stock
      const totalStock = medication.batches.reduce((sum, batch) => sum + batch.quantity, 0)

      if (totalStock < item.quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for ${medication.name}. Available: ${totalStock}, Requested: ${item.quantity}` },
          { status: 400 }
        )
      }
    }

    // Generate invoice number
    const lastSale = await prisma.sale.findFirst({
      where: { pharmacyId: user.pharmacyId },
      orderBy: { invoiceNumber: 'desc' },
    })

    let nextInvoiceNumber = 'INV-2024-0001'
    if (lastSale?.invoiceNumber) {
      const match = lastSale.invoiceNumber.match(/INV-(\d{4})-(\d+)/)
      if (match) {
        const year = match[1]
        const number = parseInt(match[2])
        const currentYear = new Date().getFullYear().toString()
        if (year === currentYear) {
          nextInvoiceNumber = `INV-${year}-${String(number + 1).padStart(4, '0')}`
        } else {
          nextInvoiceNumber = `INV-${currentYear}-0001`
        }
      }
    }

    // Create sale with items and update inventory
    const result = await prisma.$transaction(async (tx) => {
      // Create sale
      const sale = await tx.sale.create({
        data: {
          invoiceNumber: nextInvoiceNumber,
          customerId: data.customerId || null,
          prescriptionId: data.prescriptionId || null,
          subtotal: data.subtotal,
          discount: data.discount,
          tax: data.tax,
          totalAmount: data.totalAmount,
          amountPaid: data.totalAmount, // Assuming full payment for now
          balanceDue: 0,
          paymentMethod: data.paymentMethod,
          paymentStatus: 'PAID',
          notes: data.notes,
          pharmacyId: user.pharmacyId,
          branchId: user.branchId || null,
          soldById: user.id,
          items: {
            create: await Promise.all(
              data.items.map(async (item) => {
                // Get medication with batches for stock calculation
                const medication = await tx.medication.findUnique({
                  where: { id: item.medicationId },
                  include: {
                    batches: {
                      where: {
                        expiryDate: { gt: new Date() },
                        quantity: { gt: 0 },
                      },
                      orderBy: { expiryDate: 'asc' }, // FIFO
                    },
                  },
                })

                // Find batch for this medication (FIFO)
                let batch = null
                let batchNumber = null
                let previousStock = medication?.batches.reduce((sum, b) => sum + b.quantity, 0) || 0

                if (item.batchId) {
                  batch = await tx.medicationBatch.findUnique({
                    where: { id: item.batchId },
                  })
                  if (batch && batch.quantity >= item.quantity) {
                    batchNumber = batch.batchNumber
                  }
                } else if (medication?.batches && medication.batches.length > 0) {
                  // Find first batch with enough quantity, or first batch if quantity is less
                  for (const b of medication.batches) {
                    if (b.quantity >= item.quantity) {
                      batch = b
                      batchNumber = b.batchNumber
                      break
                    }
                  }
                  // If no batch has enough, use first batch (will be validated earlier)
                  if (!batch && medication.batches.length > 0) {
                    batch = medication.batches[0]
                    batchNumber = batch.batchNumber
                  }
                }

                // Deduct from batch stock
                if (batch) {
                  await tx.medicationBatch.update({
                    where: { id: batch.id },
                    data: {
                      quantity: {
                        decrement: item.quantity,
                      },
                    },
                  })
                }

                return {
                  medicationId: item.medicationId,
                  batchId: batch?.id || null,
                  quantity: item.quantity,
                  unitPrice: item.unitPrice,
                  totalPrice: item.quantity * item.unitPrice,
                  batchNumber: batchNumber || null,
                }
              })
            ),
          },
        },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              customerId: true,
            },
          },
          items: {
            include: {
              medication: {
                select: {
                  id: true,
                  name: true,
                  strength: true,
                  form: true,
                },
              },
            },
          },
          soldBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      })

      // Create inventory logs for each item (after stock deduction)
      for (const item of data.items) {
        // Get current stock after deduction
        const medication = await tx.medication.findUnique({
          where: { id: item.medicationId },
          include: {
            batches: {
              where: {
                expiryDate: { gt: new Date() },
              },
            },
          },
        })

        const newStock = medication?.batches.reduce((sum, b) => sum + b.quantity, 0) || 0
        const previousStock = newStock + item.quantity // Stock before deduction

        await tx.inventoryLog.create({
          data: {
            medicationId: item.medicationId,
            batchId: item.batchId || null,
            transactionType: 'SALE',
            quantity: -item.quantity,
            previousStock,
            newStock,
            referenceId: sale.id,
            referenceType: 'sale',
            pharmacyId: user.pharmacyId,
            branchId: user.branchId || null,
            performedById: user.id,
          },
        })
      }

      // Update customer total spent if customer exists
      if (data.customerId) {
        await tx.customer.update({
          where: { id: data.customerId },
          data: {
            totalSpent: {
              increment: data.totalAmount,
            },
            lastVisit: new Date(),
          },
        })
      }

      return sale
    })

    return NextResponse.json({
      sale: {
        ...result,
        subtotal: Number(result.subtotal),
        discount: Number(result.discount),
        tax: Number(result.tax),
        totalAmount: Number(result.totalAmount),
        amountPaid: Number(result.amountPaid),
        balanceDue: Number(result.balanceDue),
        items: result.items.map(item => ({
          ...item,
          unitPrice: Number(item.unitPrice),
          totalPrice: Number(item.totalPrice),
        })),
      },
    }, { status: 201 })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    console.error('Error creating sale:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create sale' },
      { status: 400 }
    )
  }
}

