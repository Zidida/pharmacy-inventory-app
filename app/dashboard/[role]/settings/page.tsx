import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'
import { canManageSettings } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import SettingsForm from '@/components/settings/SettingsForm'

interface SettingsPageProps {
  params: Promise<{ role: string }>
}

export default async function SettingsPage({ params }: SettingsPageProps) {
  const session = await getServerSession(authOptions)
  const { role: routeRole } = await params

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

  if (!canManageSettings(session.user.role)) {
    redirect(userDashboardPath)
  }

  // Fetch current settings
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

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Pharmacy Settings</h1>
      <SettingsForm initialSettings={settings} />
    </div>
  )
}

