import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole } from '@/lib/auth'
import { PRESCRIPTION_VIEW_ROLES, PRESCRIPTION_MANAGE_ROLES } from '@/lib/permissions'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole(PRESCRIPTION_VIEW_ROLES)
    const { id } = await params

    const prescription = await prisma.prescription.findUnique({
      where: { id, pharmacyId: user.pharmacyId },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            customerId: true,
            dateOfBirth: true,
            gender: true,
            allergies: true,
            chronicConditions: true,
          },
        },
        items: {
          include: {
            medication: {
              select: {
                id: true,
                name: true,
                genericName: true,
                brand: true,
                strength: true,
                form: true,
                sellingPrice: true,
              },
            },
          },
        },
        dispensedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        sales: {
          select: {
            id: true,
            invoiceNumber: true,
            totalAmount: true,
            createdAt: true,
          },
        },
      },
    })

    if (!prescription) {
      return NextResponse.json({ error: 'Prescription not found' }, { status: 404 })
    }

    return NextResponse.json(prescription)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 403 })
  }
}

