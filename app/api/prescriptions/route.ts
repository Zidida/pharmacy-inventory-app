import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole } from '@/lib/auth'
import { PRESCRIPTION_VIEW_ROLES, PRESCRIPTION_MANAGE_ROLES } from '@/lib/permissions'
import { z } from 'zod'

const prescriptionSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  prescriberName: z.string().min(1, 'Prescriber name is required'),
  prescriberLicense: z.string().optional(),
  diagnosis: z.string().optional(),
  issueDate: z.string().transform((str) => new Date(str)),
  expiryDate: z.string().transform((str) => new Date(str)),
  items: z.array(z.object({
    medicationId: z.string(),
    dosage: z.string().min(1, 'Dosage is required'),
    quantity: z.number().int().positive('Quantity must be positive'),
    duration: z.string().min(1, 'Duration is required'),
    instructions: z.string().optional(),
  })),
})

export async function GET(request: Request) {
  try {
    const user = await requireRole(PRESCRIPTION_VIEW_ROLES)
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const skip = (page - 1) * limit
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || '' // 'active', 'dispensed', 'expired'

    const where: any = {
      pharmacyId: user.pharmacyId,
      OR: [
        { prescriptionNumber: { contains: search, mode: 'insensitive' } },
        { prescriberName: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
      ],
    }

    // Filter by status
    if (status === 'active') {
      where.isDispensed = false
      where.expiryDate = { gte: new Date() }
    } else if (status === 'dispensed') {
      where.isDispensed = true
    } else if (status === 'expired') {
      where.expiryDate = { lt: new Date() }
      where.isDispensed = false
    }

    const [prescriptions, total] = await prisma.$transaction([
      prisma.prescription.findMany({
        where,
        skip,
        take: limit,
        orderBy: { issueDate: 'desc' },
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
          dispensedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.prescription.count({ where }),
    ])

    return NextResponse.json({ data: prescriptions, total, page, limit })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireRole(PRESCRIPTION_MANAGE_ROLES)
    const body = await request.json()
    const validatedData = prescriptionSchema.parse(body)

    // Validate expiry date is after issue date
    if (validatedData.expiryDate <= validatedData.issueDate) {
      return NextResponse.json(
        { error: 'Expiry date must be after issue date' },
        { status: 400 }
      )
    }

    // Generate prescription number
    const lastPrescription = await prisma.prescription.findFirst({
      where: { pharmacyId: user.pharmacyId },
      orderBy: { prescriptionNumber: 'desc' },
    })

    let nextPrescriptionNumber = 'RX-0001'
    if (lastPrescription?.prescriptionNumber) {
      const lastNumber = parseInt(lastPrescription.prescriptionNumber.split('-')[1])
      nextPrescriptionNumber = `RX-${(lastNumber + 1).toString().padStart(4, '0')}`
    }

    // Create prescription with items
    const prescription = await prisma.prescription.create({
      data: {
        prescriptionNumber: nextPrescriptionNumber,
        customerId: validatedData.customerId,
        prescriberName: validatedData.prescriberName,
        prescriberLicense: validatedData.prescriberLicense,
        diagnosis: validatedData.diagnosis,
        issueDate: validatedData.issueDate,
        expiryDate: validatedData.expiryDate,
        pharmacyId: user.pharmacyId,
        items: {
          create: validatedData.items.map((item) => ({
            medicationId: item.medicationId,
            dosage: item.dosage,
            quantity: item.quantity,
            duration: item.duration,
            instructions: item.instructions,
          })),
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
      },
    })

    return NextResponse.json(prescription, { status: 201 })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
}

