import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { PRESCRIPTION_VIEW_ROLES, PRESCRIPTION_MANAGE_ROLES } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import PrescriptionsList from '@/components/prescriptions/PrescriptionsList'

interface PrescriptionsPageProps {
  params: Promise<{ role: string }>
  searchParams: Promise<{ page?: string; search?: string; status?: string }>
}

export default async function PrescriptionsPage({ params, searchParams }: PrescriptionsPageProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params
  const resolvedSearchParams = await searchParams

  if (!session) {
    redirect('/login')
  }

  const userDashboardPath = getDashboardPath(session.user.role as UserRole)
  const roleMapping: Record<string, UserRole> = {
    'admin': 'ADMIN',
    'owner': 'OWNER',
    'pharmacist': 'PHARMACIST',
    'technician': 'TECHNICIAN',
    'inventory-manager': 'INVENTORY_MANAGER',
  }
  const routeUserRole = roleMapping[routeRole]

  if (routeUserRole !== session.user.role) {
    redirect(userDashboardPath)
  }

  if (!PRESCRIPTION_VIEW_ROLES.includes(session.user.role)) {
    redirect(userDashboardPath)
  }

  const canManage = PRESCRIPTION_MANAGE_ROLES.includes(session.user.role)

  const page = parseInt(resolvedSearchParams.page || '1')
  const limit = 10
  const skip = (page - 1) * limit
  const status = resolvedSearchParams.status || ''

  const where: any = {
    pharmacyId: session.user.pharmacyId,
    OR: [
      { prescriptionNumber: { contains: resolvedSearchParams.search || '', mode: 'insensitive' } },
      { prescriberName: { contains: resolvedSearchParams.search || '', mode: 'insensitive' } },
      { customer: { name: { contains: resolvedSearchParams.search || '', mode: 'insensitive' } } },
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

  // Get customers and medications for the form
  const customers = await prisma.customer.findMany({
    where: { pharmacyId: session.user.pharmacyId },
    select: { id: true, name: true, phone: true, customerId: true },
    orderBy: { name: 'asc' },
  })

  const medications = await prisma.medication.findMany({
    where: { pharmacyId: session.user.pharmacyId },
    select: { id: true, name: true, strength: true, form: true, requiresPrescription: true },
    orderBy: { name: 'asc' },
  })

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Prescription Management</h1>
      <PrescriptionsList
        initialPrescriptions={prescriptions}
        initialTotal={total}
        initialPage={page}
        initialLimit={limit}
        initialSearch={resolvedSearchParams.search || ''}
        initialStatus={status}
        customers={customers}
        medications={medications}
        canManage={canManage}
      />
    </div>
  )
}

