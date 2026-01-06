import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { canViewPurchaseOrders } from '@/lib/permissions'
import { getReorderSuggestions } from '@/lib/inventory/reorder'

// GET - Get reorder suggestions
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!canViewPurchaseOrders(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const suggestions = await getReorderSuggestions(session.user.pharmacyId)

    // Calculate summary statistics
    const summary = {
      total: suggestions.length,
      critical: suggestions.filter(s => s.urgency === 'CRITICAL').length,
      high: suggestions.filter(s => s.urgency === 'HIGH').length,
      medium: suggestions.filter(s => s.urgency === 'MEDIUM').length,
      low: suggestions.filter(s => s.urgency === 'LOW').length,
      totalEstimatedCost: suggestions.reduce((sum, s) => sum + s.estimatedCost, 0),
      itemsWithoutSupplier: suggestions.filter(s => !s.supplierId).length
    }

    return NextResponse.json({
      suggestions,
      summary
    })
  } catch (error) {
    console.error('Error fetching reorder suggestions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reorder suggestions' },
      { status: 500 }
    )
  }
}

