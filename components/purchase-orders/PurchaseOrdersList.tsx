'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { PurchaseOrderForm } from './PurchaseOrderForm'
import { Plus, ShoppingCart, Filter, Eye, Package as PackageIcon, Calendar, User } from 'lucide-react'
import { format } from 'date-fns'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

interface PurchaseOrder {
  id: string
  orderNumber: string
  supplier: {
    id: string
    name: string
  }
  orderedBy: {
    id: string
    name: string
  }
  totalAmount: number
  status: string
  orderDate: Date
  expectedDate: Date | null
  deliveredDate: Date | null
  notes: string | null
  items: Array<{
    id: string
    medication: {
      id: string
      name: string
      sku: string
    }
    quantity: number
    receivedQuantity: number
    unitCost: number
    totalCost: number
  }>
  _count: {
    items: number
  }
}

interface PurchaseOrdersListProps {
  initialOrders: PurchaseOrder[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialStatus: string
  initialSupplierId: string
  suppliers: Array<{ id: string; name: string }>
  canManage: boolean
}

export default function PurchaseOrdersList({
  initialOrders,
  initialTotal,
  initialPage,
  initialLimit,
  initialStatus,
  initialSupplierId,
  suppliers,
  canManage
}: PurchaseOrdersListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [status, setStatus] = useState(initialStatus)
  const [supplierId, setSupplierId] = useState(initialSupplierId)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  const totalPages = Math.ceil(initialTotal / initialLimit)

  const updateFilters = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString())
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    })
    params.set('page', '1') // Reset to page 1 on filter change

    startTransition(() => {
      router.push(`?${params.toString()}`)
    })
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'success' | 'warning' | 'danger' | 'info', label: string }> = {
      DRAFT: { variant: 'default', label: 'Draft' },
      PENDING: { variant: 'info', label: 'Pending' },
      APPROVED: { variant: 'info', label: 'Approved' },
      ORDERED: { variant: 'info', label: 'Ordered' },
      SHIPPED: { variant: 'warning', label: 'Shipped' },
      PARTIALLY_DELIVERED: { variant: 'warning', label: 'Partially Delivered' },
      DELIVERED: { variant: 'success', label: 'Delivered' },
      CANCELLED: { variant: 'danger', label: 'Cancelled' }
    }
    const config = variants[status] || { variant: 'default' as const, label: status }
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  const canReceive = (order: PurchaseOrder) => {
    return ['ORDERED', 'SHIPPED', 'PARTIALLY_DELIVERED'].includes(order.status) && canManage
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Purchase Orders</h1>
          <p className="text-gray-600 mt-1">
            Manage purchase orders and receive goods
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => setShowAddModal(true)}
            variant="primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Purchase Order
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="w-fit"
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </Button>
            {showFilters && (
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value)
                      updateFilters({ status: e.target.value })
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                  >
                    <option value="">All Status</option>
                    <option value="DRAFT">Draft</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="ORDERED">Ordered</option>
                    <option value="SHIPPED">Shipped</option>
                    <option value="PARTIALLY_DELIVERED">Partially Delivered</option>
                    <option value="DELIVERED">Delivered</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Supplier
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => {
                      setSupplierId(e.target.value)
                      updateFilters({ supplierId: e.target.value })
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                  >
                    <option value="">All Suppliers</option>
                    {suppliers.map(supplier => (
                      <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Purchase Orders Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Purchase Orders ({initialTotal} {initialTotal === 1 ? 'order' : 'orders'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : initialOrders.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No purchase orders found</p>
              {canManage && (
                <Button
                  onClick={() => setShowAddModal(true)}
                  variant="primary"
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create First Purchase Order
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order Number</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total Amount</TableHead>
                      <TableHead>Order Date</TableHead>
                      <TableHead>Expected Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialOrders.map((order) => {
                      const allItemsReceived = order.items.every(item => item.receivedQuantity >= item.quantity)
                      const someItemsReceived = order.items.some(item => item.receivedQuantity > 0)
                      
                      return (
                        <TableRow key={order.id}>
                          <TableCell>
                            <div className="font-medium text-gray-900">{order.orderNumber}</div>
                            <div className="text-xs text-gray-500">
                              by {order.orderedBy.name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{order.supplier.name}</div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <PackageIcon className="w-4 h-4 text-gray-400" />
                              <span className="text-sm">
                                {order._count.items} {order._count.items === 1 ? 'item' : 'items'}
                              </span>
                              {someItemsReceived && (
                                <span className="text-xs text-gray-500">
                                  ({order.items.reduce((sum, item) => sum + item.receivedQuantity, 0)} received)
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-gray-900">
                              SLL {order.totalAmount.toLocaleString()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm text-gray-600">
                              {format(order.orderDate, 'MMM dd, yyyy')}
                            </div>
                          </TableCell>
                          <TableCell>
                            {order.expectedDate ? (
                              <div className="text-sm text-gray-600">
                                {format(order.expectedDate, 'MMM dd, yyyy')}
                              </div>
                            ) : (
                              <span className="text-sm text-gray-400">Not set</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(order.status)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  // TODO: Navigate to order detail page
                                  alert('Order detail page coming soon')
                                }}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              {canReceive(order) && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-teal-600 hover:text-teal-700"
                                  onClick={() => {
                                    // TODO: Navigate to receive page
                                    alert('Receive page coming soon')
                                  }}
                                >
                                  Receive
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-between">
                  <div className="text-sm text-gray-500">
                    Showing {((initialPage - 1) * initialLimit) + 1} to {Math.min(initialPage * initialLimit, initialTotal)} of {initialTotal} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const params = new URLSearchParams(searchParams.toString())
                        params.set('page', String(initialPage - 1))
                        router.push(`?${params.toString()}`)
                      }}
                      disabled={initialPage === 1 || isPending}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-gray-500">
                      Page {initialPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const params = new URLSearchParams(searchParams.toString())
                        params.set('page', String(initialPage + 1))
                        router.push(`?${params.toString()}`)
                      }}
                      disabled={initialPage === totalPages || isPending}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Add Modal */}
      {canManage && (
        <Modal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          title="Create Purchase Order"
          size="lg"
        >
          <PurchaseOrderForm
            suppliers={suppliers}
            onSuccess={() => {
              setShowAddModal(false)
              router.refresh()
            }}
            onCancel={() => setShowAddModal(false)}
          />
        </Modal>
      )}
    </div>
  )
}

