'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Package, AlertTriangle, TrendingDown, TrendingUp, Plus, Filter } from 'lucide-react'
import { format } from 'date-fns'
import InventoryAdjustmentForm from './InventoryAdjustmentForm'
import { useRouter } from 'next/navigation'

interface StockLevel {
  medication: {
    id: string
    name: string
    sku: string
    category: string
    form: string
    strength: string
    costPrice: number
    sellingPrice: number
  }
  stock: {
    total: number
    min: number
    max: number
    reorderPoint: number
    percentage: number
    isLowStock: boolean
    isOutOfStock: boolean
    status: string
  }
  batches: number
  supplier: {
    id: string
    name: string
  } | null
}

interface InventoryLog {
  id: string
  transactionType: string
  quantity: number
  previousStock: number
  newStock: number
  reason: string | null
  notes: string | null
  createdAt: Date
  medication: {
    id: string
    name: string
    sku: string
  }
  batch: {
    id: string
    batchNumber: string
  } | null
  performedBy: {
    name: string
    role: string
  }
}

interface InventoryDashboardProps {
  initialStockLevels: StockLevel[]
  initialSummary: {
    total: number
    lowStock: number
    outOfStock: number
    inStock: number
  }
  initialRecentLogs: InventoryLog[]
  initialStats: {
    totalMedications: number
    lowStockAlerts: number
    expiryAlerts: number
    transactionsLast30Days: number
  }
  medications: Array<{
    id: string
    name: string
    sku: string
    batches: Array<{
      id: string
      batchNumber: string
      currentStock: number
    }>
  }>
  canManage: boolean
}

export default function InventoryDashboard({
  initialStockLevels,
  initialSummary,
  initialRecentLogs,
  initialStats,
  medications,
  canManage
}: InventoryDashboardProps) {
  const router = useRouter()
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false)
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [search, setSearch] = useState('')

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'IN_STOCK':
        return <Badge variant="success">In Stock</Badge>
      case 'LOW_STOCK':
        return <Badge variant="warning">Low Stock</Badge>
      case 'OUT_OF_STOCK':
        return <Badge variant="danger">Out of Stock</Badge>
      default:
        return <Badge variant="default">{status}</Badge>
    }
  }

  const getTransactionTypeColor = (type: string) => {
    switch (type) {
      case 'PURCHASE':
      case 'RETURN':
        return 'text-green-600'
      case 'SALE':
      case 'DAMAGE':
        return 'text-red-600'
      case 'ADJUSTMENT':
        return 'text-blue-600'
      case 'TRANSFER':
        return 'text-purple-600'
      default:
        return 'text-gray-600'
    }
  }

  const filteredStockLevels = initialStockLevels.filter(level => {
    if (search && !level.medication.name.toLowerCase().includes(search.toLowerCase()) && 
        !level.medication.sku.toLowerCase().includes(search.toLowerCase())) {
      return false
    }
    if (lowStockOnly && !level.stock.isLowStock && !level.stock.isOutOfStock) {
      return false
    }
    return true
  })

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Inventory Management</h1>
          <p className="text-gray-600 mt-1">
            Track stock levels and inventory movements
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => setShowAdjustmentModal(true)}
            variant="primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            Adjust Stock
          </Button>
        )}
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Medications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-teal-600">
                {initialStats.totalMedications}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-amber-600">
                {initialStats.lowStockAlerts}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Expiry Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-red-600">
                {initialStats.expiryAlerts}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">
              Transactions (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-blue-600">
                {initialStats.transactionsLast30Days}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stock Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Items</p>
                <p className="text-2xl font-bold text-gray-900">{initialSummary.total}</p>
              </div>
              <Package className="w-8 h-8 text-teal-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">In Stock</p>
                <p className="text-2xl font-bold text-green-600">{initialSummary.inStock}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Low Stock</p>
                <p className="text-2xl font-bold text-amber-600">{initialSummary.lowStock}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-amber-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Out of Stock</p>
                <p className="text-2xl font-bold text-red-600">{initialSummary.outOfStock}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search medications..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-sm font-medium text-gray-700">Low Stock Only</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stock Levels Table */}
      <Card>
        <CardHeader>
          <CardTitle>Stock Levels</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredStockLevels.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No stock levels found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medication</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Min/Max</TableHead>
                    <TableHead>Stock %</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Batches</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStockLevels.map((level) => (
                    <TableRow key={level.medication.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium text-gray-900">{level.medication.name}</div>
                          <div className="text-sm text-gray-500">
                            {level.medication.form} {level.medication.strength}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-sm">{level.medication.sku}</span>
                      </TableCell>
                      <TableCell>
                        <div className={level.stock.isLowStock ? 'text-amber-600 font-semibold' : 'text-gray-900'}>
                          {level.stock.total}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-gray-600">
                          {level.stock.min} / {level.stock.max}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-[100px]">
                            <div
                              className={`h-2 rounded-full ${
                                level.stock.percentage > 50 
                                  ? 'bg-green-600' 
                                  : level.stock.percentage > 25 
                                  ? 'bg-amber-600' 
                                  : 'bg-red-600'
                              }`}
                              style={{ width: `${Math.min(100, level.stock.percentage)}%` }}
                            />
                          </div>
                          <span className="text-sm text-gray-600">{Math.round(level.stock.percentage)}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(level.stock.status)}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-600">{level.batches}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Inventory Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {initialRecentLogs.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">No transactions found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Medication</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Previous</TableHead>
                    <TableHead>New Stock</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Performed By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {initialRecentLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm text-gray-600">
                        {format(new Date(log.createdAt), 'MMM dd, yyyy HH:mm')}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{log.medication.name}</div>
                          <div className="text-xs text-gray-500">{log.medication.sku}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={`text-sm font-medium ${getTransactionTypeColor(log.transactionType)}`}>
                          {log.transactionType}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={log.quantity > 0 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>
                          {log.quantity > 0 ? '+' : ''}{log.quantity}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {log.previousStock}
                      </TableCell>
                      <TableCell className="text-sm font-medium text-gray-900">
                        {log.newStock}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {log.reason || '-'}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {log.performedBy.name}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Adjustment Modal */}
      {canManage && (
        <Modal
          isOpen={showAdjustmentModal}
          onClose={() => setShowAdjustmentModal(false)}
          title="Adjust Inventory Stock"
          size="lg"
        >
          <InventoryAdjustmentForm
            medications={medications}
            onSuccess={() => {
              setShowAdjustmentModal(false)
              router.refresh()
            }}
            onCancel={() => setShowAdjustmentModal(false)}
          />
        </Modal>
      )}
    </div>
  )
}

