import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { canManageSettings } from '@/lib/permissions'
import { z } from 'zod'

const settingsSchema = z.object({
  lowStockThreshold: z.number().int().positive(),
  expiryAlertDays: z.number().int().positive(),
  enableSMSAlerts: z.boolean(),
  enableEmailAlerts: z.boolean(),
  autoReorderEnabled: z.boolean(),
  requirePrescription: z.boolean(),
  allowNegativeStock: z.boolean(),
  enableBarcodeScanning: z.boolean(),
  notifyOnLowStock: z.boolean(),
  notifyOnExpiry: z.boolean(),
  notifyOnStockout: z.boolean(),
})

// GET - Get pharmacy settings
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageSettings(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let settings = await prisma.pharmacySettings.findUnique({
      where: { pharmacyId: session.user.pharmacyId },
    })

    // Create default settings if they don't exist
    if (!settings) {
      settings = await prisma.pharmacySettings.create({
        data: {
          pharmacyId: session.user.pharmacyId,
        },
      })
    }

    return NextResponse.json({ settings })
  } catch (error) {
    console.error('Error fetching settings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch settings' },
      { status: 500 }
    )
  }
}

// PUT - Update pharmacy settings
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canManageSettings(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const data = settingsSchema.parse(body)

    // Upsert settings
    const settings = await prisma.pharmacySettings.upsert({
      where: { pharmacyId: session.user.pharmacyId },
      update: data,
      create: {
        ...data,
        pharmacyId: session.user.pharmacyId,
      },
    })

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        resourceType: 'settings',
        resourceId: settings.id,
        userId: session.user.id,
        pharmacyId: session.user.pharmacyId,
        details: {
          changes: data,
        },
      },
    })

    return NextResponse.json({ settings })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }

    console.error('Error updating settings:', error)
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    )
  }
}

