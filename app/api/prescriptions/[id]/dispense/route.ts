import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole } from '@/lib/auth'
import { PRESCRIPTION_MANAGE_ROLES } from '@/lib/permissions'

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole(PRESCRIPTION_MANAGE_ROLES)
    const { id } = await params

    // Check if prescription exists and belongs to pharmacy
    const prescription = await prisma.prescription.findUnique({
      where: { id, pharmacyId: user.pharmacyId },
      include: {
        items: {
          include: {
            medication: true,
          },
        },
      },
    })

    if (!prescription) {
      return NextResponse.json({ error: 'Prescription not found' }, { status: 404 })
    }

    if (prescription.isDispensed) {
      return NextResponse.json(
        { error: 'Prescription has already been dispensed' },
        { status: 400 }
      )
    }

    // Check if prescription has expired
    if (prescription.expiryDate < new Date()) {
      return NextResponse.json(
        { error: 'Cannot dispense expired prescription' },
        { status: 400 }
      )
    }

    // Mark prescription as dispensed
    const updatedPrescription = await prisma.prescription.update({
      where: { id },
      data: {
        isDispensed: true,
        dispensedAt: new Date(),
        dispensedById: user.id,
        items: {
          updateMany: {
            where: { prescriptionId: id },
            data: { isDispensed: true },
          },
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
        dispensedBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return NextResponse.json(updatedPrescription)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
}

