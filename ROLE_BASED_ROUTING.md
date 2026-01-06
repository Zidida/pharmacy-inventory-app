# Role-Based Dashboard Routing

## Overview
The system now implements role-based dashboard routing where each user role has its own dedicated dashboard path. Users can only access routes within their role's dashboard scope.

## Dashboard Paths

Each role has its own dashboard path:

- **ADMIN**: `/dashboard/admin`
- **OWNER**: `/dashboard/owner`
- **PHARMACIST**: `/dashboard/pharmacist`
- **TECHNICIAN**: `/dashboard/technician`
- **INVENTORY_MANAGER**: `/dashboard/inventory-manager`

## Route Structure

All pages within a role's dashboard follow this pattern:

```
/dashboard/{role}/{page}
```

### Examples:

#### Admin Routes:
- `/dashboard/admin` - Admin dashboard
- `/dashboard/admin/users` - User management
- `/dashboard/admin/medications` - Medications
- `/dashboard/admin/inventory` - Inventory
- `/dashboard/admin/sales` - Sales
- `/dashboard/admin/settings` - Settings

#### Pharmacist Routes:
- `/dashboard/pharmacist` - Pharmacist dashboard
- `/dashboard/pharmacist/medications` - Medications
- `/dashboard/pharmacist/prescriptions` - Prescriptions
- `/dashboard/pharmacist/sales` - Sales
- `/dashboard/pharmacist/customers` - Customers

#### Technician Routes:
- `/dashboard/technician` - Technician dashboard
- `/dashboard/technician/sales` - Sales (POS)
- `/dashboard/technician/customers` - Customers

#### Inventory Manager Routes:
- `/dashboard/inventory-manager` - Inventory Manager dashboard
- `/dashboard/inventory-manager/inventory` - Inventory
- `/dashboard/inventory-manager/stock-take` - Stock Take
- `/dashboard/inventory-manager/purchase-orders` - Purchase Orders

#### Owner Routes:
- `/dashboard/owner` - Owner dashboard (full access)
- `/dashboard/owner/users` - User management
- `/dashboard/owner/settings` - Settings
- All other pages accessible

## Available Routes Per Role

### Common Routes (All Roles):
- `dashboard` - Main dashboard
- `medications` - Medication catalog
- `inventory` - Inventory management
- `purchaseOrders` - Purchase orders
- `sales` - Sales/POS
- `customers` - Customer management
- `suppliers` - Supplier management
- `alerts` - System alerts
- `reports` - Reports and analytics

### Admin & Owner Only:
- `users` - User management
- `branches` - Branch management
- `settings` - System settings

### Pharmacist & Technician:
- `prescriptions` - Prescription management

### Inventory Manager, Admin & Owner:
- `stockTake` - Stock take/audit

## Implementation Details

### 1. Route Utilities (`lib/routes.ts`)

The `getRoleRoutes()` function provides all routes for a specific role:

```typescript
const routes = getRoleRoutes(user.role)
// Returns: {
//   dashboard: '/dashboard/admin',
//   medications: '/dashboard/admin/medications',
//   ...
// }
```

### 2. Authentication Flow

1. User logs in at `/login`
2. System fetches user session
3. User is redirected to their role-specific dashboard
4. Example: Admin → `/dashboard/admin`

### 3. Middleware Protection

The middleware (`middleware.ts`):
- Checks if user is authenticated
- Verifies user is accessing their own role's routes
- Redirects users attempting to access other roles' dashboards to their own dashboard

### 4. Sidebar Navigation

The sidebar automatically:
- Generates routes based on the user's role
- Shows only menu items relevant to the user's role
- Uses role-specific paths for all navigation links

## Security Features

1. **Route Verification**: Users cannot access other roles' dashboards
2. **Automatic Redirect**: Users accessing wrong role routes are redirected
3. **Protected Routes**: All dashboard routes require authentication
4. **Role-Based Menu**: Sidebar only shows accessible pages

## Creating New Pages

When creating a new page for a specific role:

1. Create the page at: `app/dashboard/[role]/{page}/page.tsx`
2. Add the route to `lib/routes.ts` in `getRoleRoutes()` function
3. Add menu item to sidebar if needed
4. Ensure route access control in the page component

### Example: Creating `/dashboard/admin/users` page

```typescript
// app/dashboard/[role]/users/page.tsx
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { redirect } from 'next/navigation'
import { getDashboardPath } from '@/lib/routes'

export default async function UsersPage({ params }: { params: { role: string } }) {
  const session = await getServerSession(authOptions)
  
  if (!session) redirect('/login')
  
  // Verify access
  const userDashboardPath = getDashboardPath(session.user.role)
  if (`/dashboard/${params.role}` !== userDashboardPath) {
    redirect(userDashboardPath)
  }
  
  // Only ADMIN and OWNER can access users page
  if (session.user.role !== 'ADMIN' && session.user.role !== 'OWNER') {
    redirect(userDashboardPath)
  }
  
  // Page content...
}
```

## Testing

### Test Scenarios:

1. **Login as Admin**:
   - Should redirect to `/dashboard/admin`
   - Should see Admin-specific menu items
   - Cannot access `/dashboard/pharmacist`

2. **Login as Pharmacist**:
   - Should redirect to `/dashboard/pharmacist`
   - Should see Pharmacist-specific menu items
   - Cannot access `/dashboard/admin/users`

3. **Direct URL Access**:
   - Admin accessing `/dashboard/pharmacist` → Redirected to `/dashboard/admin`
   - Unauthenticated user → Redirected to `/login`

## Files Modified

- `lib/routes.ts` - Route utility functions
- `app/login/page.tsx` - Login redirect logic
- `app/dashboard/[role]/layout.tsx` - Role-based layout
- `app/dashboard/[role]/page.tsx` - Role-based dashboard
- `components/layout/Sidebar.tsx` - Role-based navigation
- `middleware.ts` - Route protection
- `app/page.tsx` - Home redirect

## Notes

- All route paths are generated dynamically based on user role
- The system ensures users can only access routes within their role scope
- Menu items are filtered based on user permissions
- Role names in URLs use kebab-case (e.g., `inventory-manager`)

