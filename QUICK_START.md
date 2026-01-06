# Quick Start Guide - Pharmacy Inventory System

## Immediate Next Steps (This Week)

### Step 1: Environment Setup (30 minutes)

1. **Create `.env.local` file** in the project root:
```env
# Database
DATABASE_URL="postgresql://username:password@localhost:5432/pharmacy_db?schema=public"
DIRECT_URL="postgresql://username:password@localhost:5432/pharmacy_db?schema=public"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here-generate-with-openssl-rand-base64-32"

# App
NODE_ENV="development"
```

2. **Generate NextAuth secret**:
```bash
openssl rand -base64 32
```
Copy the output to `NEXTAUTH_SECRET` in `.env.local`

3. **Verify database connection**:
```bash
npm run db:studio
```
This should open Prisma Studio. If it doesn't, check your database credentials.

---

### Step 2: Create Core Infrastructure Files (2 hours)

#### 2.1 Create Prisma Client Singleton
Create `lib/prisma.ts`:
```typescript
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

#### 2.2 Create Auth Utilities
Create `lib/auth.ts`:
```typescript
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
```

#### 2.3 Create Type Definitions
Create `types/next-auth.d.ts`:
```typescript
import { UserRole } from '@prisma/client'
import 'next-auth'

declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      role: UserRole
      pharmacyId: string
    }
  }

  interface User {
    role: UserRole
    pharmacyId: string
  }
}
```

---

### Step 3: Set Up NextAuth (3 hours)

#### 3.1 Create NextAuth API Route
Create `app/api/auth/[...nextauth]/route.ts`:
```typescript
import NextAuth, { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email }
        })

        if (!user || !user.isActive) {
          return null
        }

        const isValid = await bcrypt.compare(
          credentials.password,
          user.password
        )

        if (!isValid) {
          return null
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLogin: new Date() }
        })

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          pharmacyId: user.pharmacyId
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.pharmacyId = user.pharmacyId
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as UserRole
        session.user.pharmacyId = token.pharmacyId as string
      }
      return session
    }
  },
  pages: {
    signIn: '/login'
  },
  session: {
    strategy: 'jwt'
  },
  secret: process.env.NEXTAUTH_SECRET
}

const handler = NextAuth(authOptions)
export { handler as GET, handler as POST }
```

---

### Step 4: Create Login Page (2 hours)

#### 4.1 Create Login Page
Create `app/login/page.tsx`:
```typescript
'use client'

import { signIn } from 'next-auth/react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false
      })

      if (result?.error) {
        setError('Invalid email or password')
      } else {
        router.push('/dashboard')
        router.refresh()
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-md space-y-8 rounded-lg bg-white p-8 shadow-md">
        <div>
          <h2 className="text-center text-3xl font-bold">
            Pharmacy Inventory System
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Sign in to your account
          </p>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}
          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <div className="text-center text-xs text-gray-500">
          <p>Test Credentials:</p>
          <p>admin@pharmacy.com / password123</p>
        </div>
      </div>
    </div>
  )
}
```

#### 4.2 Update Root Layout
Update `app/layout.tsx` to include NextAuth SessionProvider:
```typescript
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";

// ... existing font setup ...

export const metadata: Metadata = {
  title: "Pharmacy Inventory System",
  description: "Cloud-Based Inventory and Supply Chain Management System for Pharmacies",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <SessionProvider>
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
```

Create `components/providers/SessionProvider.tsx`:
```typescript
'use client'

import { SessionProvider as NextAuthSessionProvider } from 'next-auth/react'

export default function SessionProvider({
  children
}: {
  children: React.ReactNode
}) {
  return <NextAuthSessionProvider>{children}</NextAuthSessionProvider>
}
```

---

### Step 5: Create Basic Dashboard Layout (3 hours)

#### 5.1 Create Middleware for Route Protection
Create `middleware.ts` in root:
```typescript
import { withAuth } from 'next-auth/middleware'

export default withAuth({
  pages: {
    signIn: '/login'
  }
})

export const config = {
  matcher: ['/dashboard/:path*', '/medications/:path*', '/inventory/:path*']
}
```

#### 5.2 Create Dashboard Layout
Create `app/dashboard/layout.tsx`:
```typescript
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'

export default async function DashboardLayout({
  children
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    redirect('/login')
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar user={session.user} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header user={session.user} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
```

#### 5.3 Create Dashboard Page
Create `app/dashboard/page.tsx`:
```typescript
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { redirect } from 'next/navigation'

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    redirect('/login')
  }

  // Fetch dashboard statistics
  const stats = await prisma.$transaction([
    prisma.medication.count({ where: { pharmacyId: session.user.pharmacyId } }),
    prisma.sale.count({ where: { pharmacyId: session.user.pharmacyId } }),
    prisma.lowStockAlert.count({ 
      where: { 
        pharmacyId: session.user.pharmacyId,
        isResolved: false 
      } 
    }),
    prisma.expiryAlert.count({
      where: {
        pharmacyId: session.user.pharmacyId,
        isResolved: false
      }
    })
  ])

  const [medicationCount, saleCount, lowStockCount, expiryAlertCount] = stats

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm font-medium">Total Medications</h3>
          <p className="text-3xl font-bold mt-2">{medicationCount}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm font-medium">Total Sales</h3>
          <p className="text-3xl font-bold mt-2">{saleCount}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm font-medium">Low Stock Alerts</h3>
          <p className="text-3xl font-bold mt-2 text-orange-600">{lowStockCount}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm font-medium">Expiry Alerts</h3>
          <p className="text-3xl font-bold mt-2 text-red-600">{expiryAlertCount}</p>
        </div>
      </div>
    </div>
  )
}
```

---

### Step 6: Create Basic Sidebar Component (2 hours)

Create `components/layout/Sidebar.tsx`:
```typescript
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { UserRole } from '@prisma/client'

interface SidebarProps {
  user: {
    name: string
    role: UserRole
  }
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname()

  const menuItems = [
    { href: '/dashboard', label: 'Dashboard', icon: '📊' },
    { href: '/medications', label: 'Medications', icon: '💊' },
    { href: '/inventory', label: 'Inventory', icon: '📦' },
    { href: '/purchase-orders', label: 'Purchase Orders', icon: '🛒' },
    { href: '/sales', label: 'Sales', icon: '💰' },
    { href: '/customers', label: 'Customers', icon: '👥' },
    { href: '/suppliers', label: 'Suppliers', icon: '🏢' },
    { href: '/alerts', label: 'Alerts', icon: '🔔' },
    { href: '/reports', label: 'Reports', icon: '📈' },
  ]

  return (
    <div className="w-64 bg-gray-800 text-white flex flex-col">
      <div className="p-6 border-b border-gray-700">
        <h1 className="text-xl font-bold">Pharmacy System</h1>
        <p className="text-sm text-gray-400 mt-1">{user.name}</p>
        <p className="text-xs text-gray-500 mt-1">{user.role}</p>
      </div>
      
      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                isActive
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-300 hover:bg-gray-700'
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="p-4 border-t border-gray-700">
        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-300 hover:bg-gray-700 transition-colors"
        >
          <span>🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </div>
  )
}
```

Create `components/layout/Header.tsx`:
```typescript
interface HeaderProps {
  user: {
    name: string
    email: string
  }
}

export default function Header({ user }: HeaderProps) {
  return (
    <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Welcome back, {user.name}</h2>
        <div className="text-sm text-gray-600">
          {user.email}
        </div>
      </div>
    </header>
  )
}
```

---

### Step 7: Test the Setup (30 minutes)

1. **Start the development server**:
```bash
npm run dev
```

2. **Test login**:
   - Navigate to http://localhost:3000/login
   - Try logging in with: `admin@pharmacy.com` / `password123`
   - You should be redirected to `/dashboard`

3. **Verify database connection**:
   - Dashboard should display statistics from the database
   - Check that seed data is accessible

---

## Next Steps After Quick Start

Once you've completed the quick start:

1. ✅ You'll have a working authentication system
2. ✅ Basic dashboard layout in place
3. ✅ Protected routes configured
4. ✅ Database connection verified

**Next**: Follow the Implementation Plan, starting with **Phase 2: Core Inventory Management**

---

## Troubleshooting

### Database Connection Issues
- Verify PostgreSQL is running
- Check `.env.local` credentials
- Test connection with: `npm run db:studio`

### Authentication Issues
- Verify `NEXTAUTH_SECRET` is set
- Check that user exists in database: `npm run db:studio`
- Verify password hash matches (use seed data)

### TypeScript Errors
- Run: `npm run db:generate` to regenerate Prisma client
- Restart TypeScript server in VS Code
- Check `tsconfig.json` paths configuration

---

## Resources

- **NextAuth Docs**: https://next-auth.js.org/getting-started/example
- **Prisma Docs**: https://www.prisma.io/docs/getting-started
- **Next.js Docs**: https://nextjs.org/docs

---

**You're now ready to start building! 🚀**

