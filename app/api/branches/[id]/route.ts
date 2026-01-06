import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canManageBranches } from '@/lib/permissions'
import { z } from 'zod'

const branchSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  address: z.string().min(1, 'Address is required'),
  city: z.string().min(1, 'City is required'),
  countryId: z.string().min(1, 'Country is required'),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  phone: z.string().min(1, 'Phone is required'),
  isActive: z.boolean().default(true),
})

// GET - Get single branch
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

    if (!canManageBranches(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const branch = await prisma.branch.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId,
      },
      include: {
        country: {
          select: {
            id: true,
            name: true,
          },
        },
        region: {
          select: {
            id: true,
            name: true,
          },
        },
        district: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            users: true,
            stockLevels: true,
            sales: true,
          },
        },
      },
    })

    if (!branch) {
      return NextResponse.json({ error: 'Branch not found' }, { status: 404 })
    }

    return NextResponse.json({ branch })
  } catch (error) {
    console.error('Error fetching branch:', error)
    return NextResponse.json(
      { error: 'Failed to fetch branch' },
      { status: 500 }
    )
  }
}

// PUT - Update branch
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

    if (!canManageBranches(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const branch = await prisma.branch.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId,
      },
    })

    if (!branch) {
      return NextResponse.json({ error: 'Branch not found' }, { status: 404 })
    }

    const body = await request.json()
    const data = branchSchema.parse(body)

    const updatedBranch = await prisma.branch.update({
      where: { id },
      data,
      include: {
        country: {
          select: {
            id: true,
            name: true,
          },
        },
        region: {
          select: {
            id: true,
            name: true,
          },
        },
        district: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        resourceType: 'branch',
        resourceId: updatedBranch.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          changes: data,
        },
      },
    })

    return NextResponse.json({ branch: updatedBranch })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Error updating branch:', error)
    return NextResponse.json(
      { error: 'Failed to update branch' },
      { status: 500 }
    )
  }
}

// DELETE - Delete branch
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

    if (!canManageBranches(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const branch = await prisma.branch.findFirst({
      where: {
        id,
        pharmacyId: session.user.pharmacyId,
      },
      include: {
        _count: {
          select: {
            users: true,
            stockLevels: true,
            sales: true,
          },
        },
      },
    })

    if (!branch) {
      return NextResponse.json({ error: 'Branch not found' }, { status: 404 })
    }

    // Check if branch has users or stock
    if (branch._count.users > 0) {
      return NextResponse.json(
        { error: 'Cannot delete branch with assigned users' },
        { status: 400 }
      )
    }

    if (branch._count.stockLevels > 0) {
      return NextResponse.json(
        { error: 'Cannot delete branch with stock levels' },
        { status: 400 }
      )
    }

    await prisma.branch.delete({
      where: { id },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'DELETE',
        resourceType: 'branch',
        resourceId: id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          name: branch.name,
        },
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting branch:', error)
    return NextResponse.json(
      { error: 'Failed to delete branch' },
      { status: 500 }
    )
  }
}

