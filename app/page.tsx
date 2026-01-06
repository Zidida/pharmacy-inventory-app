import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { getDashboardPath } from '@/lib/routes'
import { UserRole } from '@prisma/client'

export default async function Home() {
  const session = await getServerSession(authOptions)
  
  if (session?.user?.role) {
    const dashboardPath = getDashboardPath(session.user.role as UserRole)
    redirect(dashboardPath)
  }
  
  redirect('/login')
}
