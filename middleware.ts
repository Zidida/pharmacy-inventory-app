import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'
import { getDashboardPath } from './lib/routes'
import { UserRole } from '@prisma/client'

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const pathname = req.nextUrl.pathname

    // Allow access to login page
    if (pathname === '/login') {
      return NextResponse.next()
    }

    // If user is authenticated but accessing /dashboard (without role), redirect to their role dashboard
    if (token && pathname === '/dashboard') {
      const dashboardPath = getDashboardPath(token.role as UserRole)
      return NextResponse.redirect(new URL(dashboardPath, req.url))
    }

    // Check if user is trying to access a role-specific dashboard
    if (pathname.startsWith('/dashboard/')) {
      const routeRole = pathname.split('/')[2]
      const roleMapping: Record<string, UserRole> = {
        'admin': 'ADMIN',
        'owner': 'OWNER',
        'pharmacist': 'PHARMACIST',
        'technician': 'TECHNICIAN',
        'inventory-manager': 'INVENTORY_MANAGER',
      }

      const routeUserRole = roleMapping[routeRole]
      
      // If user is trying to access a different role's dashboard, redirect to their own
      if (token && routeUserRole && routeUserRole !== token.role) {
        const userDashboardPath = getDashboardPath(token.role as UserRole)
        return NextResponse.redirect(new URL(userDashboardPath, req.url))
      }
    }

    return NextResponse.next()
  },
  {
    pages: {
      signIn: '/login'
    },
    callbacks: {
      authorized: ({ token, req }) => {
        // Allow access to login page
        if (req.nextUrl.pathname === '/login') {
          return true
        }
        // Require authentication for all other routes
        return !!token
      }
    }
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (NextAuth routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    '/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

