import { UserRole } from '@prisma/client'

/**
 * Role-based permissions for Phase 2: Core Inventory Management
 */

// Who can manage medications (CRUD)
export const MEDICATION_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'PHARMACIST',
  'INVENTORY_MANAGER'
]

// Who can view medications (read-only)
export const MEDICATION_VIEW_ROLES: UserRole[] = [
  ...MEDICATION_MANAGE_ROLES,
  'TECHNICIAN'
]

// Who can manage batches (CRUD)
export const BATCH_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'PHARMACIST',
  'INVENTORY_MANAGER'
]

// Who can view batches
export const BATCH_VIEW_ROLES: UserRole[] = [
  ...BATCH_MANAGE_ROLES,
  'TECHNICIAN'
]

// Who can manage inventory (adjustments, tracking)
export const INVENTORY_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'INVENTORY_MANAGER'
]

// Who can view inventory
export const INVENTORY_VIEW_ROLES: UserRole[] = [
  ...INVENTORY_MANAGE_ROLES,
  'PHARMACIST',
  'TECHNICIAN'
]

/**
 * Check if user role has permission to manage medications
 */
export function canManageMedications(role: UserRole): boolean {
  return MEDICATION_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view medications
 */
export function canViewMedications(role: UserRole): boolean {
  return MEDICATION_VIEW_ROLES.includes(role)
}

/**
 * Check if user role has permission to manage batches
 */
export function canManageBatches(role: UserRole): boolean {
  return BATCH_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view batches
 */
export function canViewBatches(role: UserRole): boolean {
  return BATCH_VIEW_ROLES.includes(role)
}

/**
 * Check if user role has permission to manage inventory
 */
export function canManageInventory(role: UserRole): boolean {
  return INVENTORY_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view inventory
 */
export function canViewInventory(role: UserRole): boolean {
  return INVENTORY_VIEW_ROLES.includes(role)
}

// Who can manage suppliers (CRUD)
export const SUPPLIER_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'INVENTORY_MANAGER'
]

// Who can view suppliers
export const SUPPLIER_VIEW_ROLES: UserRole[] = [
  ...SUPPLIER_MANAGE_ROLES,
  'PHARMACIST'
]

// Who can manage purchase orders (CRUD)
export const PURCHASE_ORDER_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'INVENTORY_MANAGER'
]

// Who can view purchase orders
export const PURCHASE_ORDER_VIEW_ROLES: UserRole[] = [
  ...PURCHASE_ORDER_MANAGE_ROLES,
  'PHARMACIST'
]

/**
 * Check if user role has permission to manage suppliers
 */
export function canManageSuppliers(role: UserRole): boolean {
  return SUPPLIER_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view suppliers
 */
export function canViewSuppliers(role: UserRole): boolean {
  return SUPPLIER_VIEW_ROLES.includes(role)
}

/**
 * Check if user role has permission to manage purchase orders
 */
export function canManagePurchaseOrders(role: UserRole): boolean {
  return PURCHASE_ORDER_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view purchase orders
 */
export function canViewPurchaseOrders(role: UserRole): boolean {
  return PURCHASE_ORDER_VIEW_ROLES.includes(role)
}

// Who can manage customers (CRUD)
export const CUSTOMER_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'PHARMACIST',
  'TECHNICIAN'
]

// Who can view customers
export const CUSTOMER_VIEW_ROLES: UserRole[] = [
  ...CUSTOMER_MANAGE_ROLES,
  'INVENTORY_MANAGER'
]

// Who can manage prescriptions (CRUD)
export const PRESCRIPTION_MANAGE_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'PHARMACIST'
]

// Who can view prescriptions
export const PRESCRIPTION_VIEW_ROLES: UserRole[] = [
  ...PRESCRIPTION_MANAGE_ROLES,
  'TECHNICIAN'
]

// Who can process sales (POS)
export const SALES_PROCESS_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'PHARMACIST'
]

// Who can view sales/reports
export const SALES_VIEW_ROLES: UserRole[] = [
  'ADMIN',
  'OWNER',
  'PHARMACIST',
  'INVENTORY_MANAGER'
]

/**
 * Check if user role has permission to manage customers
 */
export function canManageCustomers(role: UserRole): boolean {
  return CUSTOMER_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view customers
 */
export function canViewCustomers(role: UserRole): boolean {
  return CUSTOMER_VIEW_ROLES.includes(role)
}

/**
 * Check if user role has permission to manage prescriptions
 */
export function canManagePrescriptions(role: UserRole): boolean {
  return PRESCRIPTION_MANAGE_ROLES.includes(role)
}

/**
 * Check if user role has permission to view prescriptions
 */
export function canViewPrescriptions(role: UserRole): boolean {
  return PRESCRIPTION_VIEW_ROLES.includes(role)
}

/**
 * Check if user role has permission to process sales
 */
export function canProcessSales(role: UserRole): boolean {
  return SALES_PROCESS_ROLES.includes(role)
}

/**
 * Check if user role has permission to view sales/reports
 */
export function canViewSales(role: UserRole): boolean {
  return SALES_VIEW_ROLES.includes(role)
}

// Settings, Branches, and Users - Only OWNER and ADMIN
export const SETTINGS_MANAGE_ROLES: UserRole[] = ['ADMIN', 'OWNER']
export const BRANCH_MANAGE_ROLES: UserRole[] = ['ADMIN', 'OWNER']
export const USER_MANAGE_ROLES: UserRole[] = ['ADMIN', 'OWNER']

export function canManageSettings(role: UserRole): boolean {
  return SETTINGS_MANAGE_ROLES.includes(role)
}

export function canManageBranches(role: UserRole): boolean {
  return BRANCH_MANAGE_ROLES.includes(role)
}

export function canManageUsers(role: UserRole): boolean {
  return USER_MANAGE_ROLES.includes(role)
}

