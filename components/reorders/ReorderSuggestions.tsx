'use client'

import { useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { RefreshCw, ShoppingCart, AlertTriangle, Package, TrendingDown, CheckCircle2 } from 'lucide-react'
import { Modal } from '@/components/ui/modal'

interface ReorderSuggestion {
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

interface ReorderSuggestionsProps {
  canManage: boolean
}

export default function ReorderSuggestions({ canManage }: ReorderSuggestionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [suggestions, setSuggestions] = useState<ReorderSuggestion[]>([])
  const [summary, setSummary] = useState({
    total: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    totalEstimatedCost: 0,
    itemsWithoutSupplier: 0
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set())
  const [generating, setGenerating] = useState(false)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [groupBySupplier, setGroupBySupplier] = useState(true)

  useEffect(() => {
    loadSuggestions()
  }, [])

  const loadSuggestions = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/reorder/suggestions')
      if (!response.ok) {
        throw new Error('Failed to load suggestions')
      }
      const data = await response.json()
      setSuggestions(data.suggestions || [])
      setSummary(data.summary || summary)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const toggleSelectItem = (medicationId: string) => {
    const newSelected = new Set(selectedItems)
    if (newSelected.has(medicationId)) {
      newSelected.delete(medicationId)
    } else {
      newSelected.add(medicationId)
    }
    setSelectedItems(newSelected)
  }

  const toggleSelectAll = () => {
    if (selectedItems.size === suggestions.length) {
      setSelectedItems(new Set())
    } else {
      setSelectedItems(new Set(suggestions.map(s => s.medicationId)))
    }
  }

  const handleGeneratePOs = async () => {
    if (selectedItems.size === 0) {
      setError('Please select at least one item to generate purchase orders')
      return
    }

    setShowConfirmModal(true)
  }

  const confirmGeneratePOs = async () => {
    setGenerating(true)
    setError('')
    setShowConfirmModal(false)

    try {
      const selectedSuggestions = suggestions.filter(s => selectedItems.has(s.medicationId))
      
      // Group by supplier
      const supplierGroups = new Map<string, string[]>()
      for (const suggestion of selectedSuggestions) {
        if (!suggestion.supplierId) continue
        if (!supplierGroups.has(suggestion.supplierId)) {
          supplierGroups.set(suggestion.supplierId, [])
        }
        supplierGroups.get(suggestion.supplierId)!.push(suggestion.medicationId)
      }

      const supplierIds = Array.from(supplierGroups.keys())
      const allMedicationIds = selectedSuggestions.map(s => s.medicationId)

      const response = await fetch('/api/reorder/generate-purchase-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          supplierIds,
          medicationIds: allMedicationIds
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to generate purchase orders')
      }

      // Redirect to purchase orders page
      // Extract role from current path
      const pathParts = pathname.split('/')
      const rolePath = pathParts[2] || 'admin' // /dashboard/[role]/reorders
      router.push(`/dashboard/${rolePath}/purchase-orders`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setGenerating(false)
    }
  }

  const getUrgencyBadge = (urgency: string) => {
    const variants: Record<string, { variant: 'default' | 'success' | 'warning' | 'danger' | 'info', label: string }> = {
      CRITICAL: { variant: 'danger', label: 'Critical' },
      HIGH: { variant: 'warning', label: 'High' },
      MEDIUM: { variant: 'info', label: 'Medium' },
      LOW: { variant: 'default', label: 'Low' }
    }
    const config = variants[urgency] || { variant: 'default' as const, label: urgency }
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  // Group suggestions by supplier if enabled
  const displaySuggestions = groupBySupplier
    ? suggestions.reduce((acc, suggestion) => {
        const key = suggestion.supplierId || 'NO_SUPPLIER'
        if (!acc[key]) {
          acc[key] = []
        }
        acc[key].push(suggestion)
        return acc
      }, {} as Record<string, ReorderSuggestion[]>)
    : { all: suggestions }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reorder Suggestions</h1>
          <p className="text-gray-600 mt-1">
            Automated reordering based on stock levels and reorder points
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={loadSuggestions}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {canManage && selectedItems.size > 0 && (
            <Button
              variant="primary"
              onClick={handleGeneratePOs}
              disabled={generating}
              isLoading={generating}
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Generate Purchase Orders ({selectedItems.size})
            </Button>
          )}
        </div>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card variant="elevated">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Items</p>
                <p className="text-2xl font-bold text-gray-900">{summary.total}</p>
              </div>
              <Package className="w-8 h-8 text-teal-600" />
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Critical</p>
                <p className="text-2xl font-bold text-red-600">{summary.critical}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">High Priority</p>
                <p className="text-2xl font-bold text-amber-600">{summary.high}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-amber-600" />
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Estimated Cost</p>
                <p className="text-2xl font-bold text-blue-600">
                  SLL {summary.totalEstimatedCost.toLocaleString()}
                </p>
              </div>
              <ShoppingCart className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">No Supplier</p>
                <p className="text-2xl font-bold text-gray-600">{summary.itemsWithoutSupplier}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-gray-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Suggestions Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>
              Reorder Suggestions ({summary.total} {summary.total === 1 ? 'item' : 'items'})
            </CardTitle>
            {canManage && (
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedItems.size === suggestions.length && suggestions.length > 0}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Select All</span>
                </label>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : suggestions.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <p className="text-gray-500">No reorder suggestions at this time</p>
              <p className="text-sm text-gray-400 mt-2">All items are above their reorder points</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {canManage && <TableHead className="w-12"></TableHead>}
                    <TableHead>Medication</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Reorder Point</TableHead>
                    <TableHead>Suggested Qty</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Unit Cost</TableHead>
                    <TableHead>Estimated Cost</TableHead>
                    <TableHead>Urgency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suggestions.map((suggestion) => (
                    <TableRow key={suggestion.medicationId}>
                      {canManage && (
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selectedItems.has(suggestion.medicationId)}
                            onChange={() => toggleSelectItem(suggestion.medicationId)}
                            disabled={!suggestion.supplierId}
                            className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500 disabled:opacity-50"
                          />
                        </TableCell>
                      )}
                      <TableCell>
                        <div>
                          <div className="font-medium text-gray-900">{suggestion.medicationName}</div>
                          <div className="text-sm text-gray-500">{suggestion.sku}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-red-600">{suggestion.currentStock}</div>
                        <div className="text-xs text-gray-500">Min: {suggestion.minStockLevel}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-gray-600">{suggestion.reorderPoint}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-teal-600">{suggestion.suggestedQuantity}</div>
                        <div className="text-xs text-gray-500">Max: {suggestion.maxStockLevel}</div>
                      </TableCell>
                      <TableCell>
                        {suggestion.supplierName ? (
                          <div className="text-sm text-gray-900">{suggestion.supplierName}</div>
                        ) : (
                          <span className="text-sm text-red-600">No Supplier</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-gray-600">
                          SLL {suggestion.costPrice.toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-gray-900">
                          SLL {suggestion.estimatedCost.toLocaleString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getUrgencyBadge(suggestion.urgency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Modal */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Confirm Purchase Order Generation"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            This will create purchase order(s) for {selectedItems.size} selected item(s), grouped by supplier.
          </p>
          <p className="text-sm text-gray-500">
            The purchase orders will be created in DRAFT status and can be reviewed before submission.
          </p>
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => setShowConfirmModal(false)}
              disabled={generating}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={confirmGeneratePOs}
              disabled={generating}
              isLoading={generating}
            >
              Generate Purchase Orders
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

