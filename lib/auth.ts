import { UserRole } from '@prisma/client'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'

export async function getCurrentUser() {
  const session = await getServerSession(authOptions)
  return session?.user
}

export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error('Unauthorized')
  }
  return user
}

export function hasRole(userRole: UserRole, allowedRoles: UserRole[]) {
  return allowedRoles.includes(userRole)
}

export async function requireRole(allowedRoles: UserRole[]) {
  const user = await requireAuth()
  if (!hasRole(user.role as UserRole, allowedRoles)) {
    throw new Error('Forbidden')
  }
  return user
}

// Role hierarchy for permission checking
export const ROLE_PERMISSIONS: Record<UserRole, UserRole[]> = {
  OWNER: ['OWNER', 'ADMIN', 'PHARMACIST', 'TECHNICIAN', 'INVENTORY_MANAGER'],
  ADMIN: ['ADMIN', 'PHARMACIST', 'TECHNICIAN', 'INVENTORY_MANAGER'],
  PHARMACIST: ['PHARMACIST', 'TECHNICIAN'],
  TECHNICIAN: ['TECHNICIAN'],
  INVENTORY_MANAGER: ['INVENTORY_MANAGER'],
}

export function canAccess(userRole: UserRole, requiredRole: UserRole): boolean {
  const userPermissions = ROLE_PERMISSIONS[userRole] || []
  return userPermissions.includes(requiredRole)
}

