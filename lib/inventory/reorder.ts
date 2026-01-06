import { prisma } from '@/lib/prisma'
import { UserRole } from '@prisma/client'

export interface ReorderSuggestion {
  medicationId: string
  medicationName: string
  sku: string
  currentStock: number
  minStockLevel: number
  reorderPoint: number
  maxStockLevel: number
  suggestedQuantity: number
  supplierId: string | null
  supplierName: string | null
  costPrice: number
  estimatedCost: number
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
}

/**
 * Calculate suggested reorder quantity based on current stock and reorder parameters
 */
export function calculateReorderQuantity(
  currentStock: number,
  reorderPoint: number,
  maxStockLevel: number,
  minStockLevel: number
): number {
  // If stock is at or below reorder point, suggest ordering up to max stock level
  if (currentStock <= reorderPoint) {
    return maxStockLevel - currentStock
  }
  
  // If stock is below min, order enough to reach reorder point + safety margin
  if (currentStock < minStockLevel) {
    return Math.max(reorderPoint + (reorderPoint - minStockLevel), minStockLevel - currentStock)
  }
  
  return 0
}

/**
 * Determine urgency level based on current stock vs reorder point
 */
export function calculateUrgency(
  currentStock: number,
  reorderPoint: number,
  minStockLevel: number
): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
  if (currentStock === 0) {
    return 'CRITICAL'
  }
  
  if (currentStock <= minStockLevel) {
    return 'CRITICAL'
  }
  
  if (currentStock <= reorderPoint * 0.5) {
    return 'HIGH'
  }
  
  if (currentStock <= reorderPoint) {
    return 'MEDIUM'
  }
  
  return 'LOW'
}

/**
 * Get reorder suggestions for a pharmacy
 */
export async function getReorderSuggestions(pharmacyId: string): Promise<ReorderSuggestion[]> {
  // Get all medications for this pharmacy
  const medications = await prisma.medication.findMany({
    where: {
      pharmacyId,
      status: {
        not: 'DISCONTINUED'
      }
    },
    include: {
      supplier: {
        select: {
          id: true,
          name: true
        }
      },
      batches: {
        select: {
          currentStock: true
        }
      }
    }
  })

  const suggestions: ReorderSuggestion[] = []

  for (const medication of medications) {
    // Calculate current stock from batches
    const currentStock = medication.batches.reduce((sum, batch) => sum + batch.currentStock, 0)
    
    // Check if stock is at or below reorder point
    if (currentStock <= medication.reorderPoint) {
      const suggestedQuantity = calculateReorderQuantity(
        currentStock,
        medication.reorderPoint,
        medication.maxStockLevel,
        medication.minStockLevel
      )

      if (suggestedQuantity > 0) {
        const urgency = calculateUrgency(currentStock, medication.reorderPoint, medication.minStockLevel)
        const estimatedCost = suggestedQuantity * Number(medication.costPrice)

        suggestions.push({
          medicationId: medication.id,
          medicationName: medication.name,
          sku: medication.sku,
          currentStock,
          minStockLevel: medication.minStockLevel,
          reorderPoint: medication.reorderPoint,
          maxStockLevel: medication.maxStockLevel,
          suggestedQuantity,
          supplierId: medication.supplierId,
          supplierName: medication.supplier?.name || null,
          costPrice: Number(medication.costPrice),
          estimatedCost,
          urgency
        })
      }
    }
  }

  // Sort by urgency (CRITICAL first, then HIGH, MEDIUM, LOW)
  const urgencyOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
  suggestions.sort((a, b) => urgencyOrder[a.urgency] - urgencyOrder[b.urgency])

  return suggestions
}

/**
 * Group reorder suggestions by supplier for purchase order generation
 */
export function groupSuggestionsBySupplier(suggestions: ReorderSuggestion[]): Map<string, ReorderSuggestion[]> {
  const grouped = new Map<string, ReorderSuggestion[]>()
  
  for (const suggestion of suggestions) {
    const supplierKey = suggestion.supplierId || 'NO_SUPPLIER'
    
    if (!grouped.has(supplierKey)) {
      grouped.set(supplierKey, [])
    }
    
    grouped.get(supplierKey)!.push(suggestion)
  }
  
  return grouped
}

