import { UserRole } from '@prisma/client'

/**
 * Get the role-specific dashboard path for a user
 */
export function getDashboardPath(role: UserRole): string {
  const rolePaths: Record<UserRole, string> = {
    ADMIN: '/dashboard/admin',
    OWNER: '/dashboard/owner',
    PHARMACIST: '/dashboard/pharmacist',
    TECHNICIAN: '/dashboard/technician',
    INVENTORY_MANAGER: '/dashboard/inventory-manager',
  }
  
  return rolePaths[role] || '/dashboard/admin'
}

/**
 * Get all routes for a specific role
 */
export function getRoleRoutes(role: UserRole): Record<string, string> {
  const basePath = getDashboardPath(role)
  
  const routes: Record<string, string> = {
    dashboard: basePath,
    medications: `${basePath}/medications`,
    batches: `${basePath}/batches`,
    inventory: `${basePath}/inventory`,
    suppliers: `${basePath}/suppliers`,
    purchaseOrders: `${basePath}/purchase-orders`,
    reorders: `${basePath}/reorders`,
    customers: `${basePath}/customers`,
    prescriptions: `${basePath}/prescriptions`,
    pos: `${basePath}/pos`,
    sales: `${basePath}/sales`,
    alerts: `${basePath}/alerts`,
    reports: `${basePath}/reports`,
  }

  // Role-specific routes
  if (role === 'ADMIN' || role === 'OWNER') {
    routes.users = `${basePath}/users`
    routes.branches = `${basePath}/branches`
    routes.settings = `${basePath}/settings`
  }

  if (role === 'PHARMACIST' || role === 'TECHNICIAN') {
    routes.prescriptions = `${basePath}/prescriptions`
  }

  if (role === 'INVENTORY_MANAGER' || role === 'ADMIN' || role === 'OWNER') {
    routes.stockTake = `${basePath}/stock-take`
  }

  return routes
}

/**
 * Check if a route is accessible by a role
 */
export function isRouteAccessible(path: string, userRole: UserRole): boolean {
  // Extract the role from the path
  const pathRole = path.split('/')[2] // /dashboard/{role}/...
  
  const roleMapping: Record<string, UserRole> = {
    'admin': 'ADMIN',
    'owner': 'OWNER',
    'pharmacist': 'PHARMACIST',
    'technician': 'TECHNICIAN',
    'inventory-manager': 'INVENTORY_MANAGER',
  }
  
  const routeRole = roleMapping[pathRole]
  
  // Users can only access their own role's routes
  return routeRole === userRole
}

