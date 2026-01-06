'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Receipt, Search, Eye, Calendar, User, Download } from 'lucide-react'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { format } from 'date-fns'
import SaleDetails from './SaleDetails'

interface SaleItem {
  id: string
  medication: {
    id: string
    name: string
    strength: string
    form: string
  }
  batch: {
    id: string
    batchNumber: string
    expiryDate: Date
  } | null
  quantity: number
  unitPrice: number
  totalPrice: number
}

interface Sale {
  id: string
  invoiceNumber: string
  customer: {
    id: string
    name: string
    phone: string
    customerId: string
  } | null
  prescription: {
    id: string
    prescriptionNumber: string
  } | null
  subtotal: number
  discount: number
  tax: number
  totalAmount: number
  amountPaid: number
  balanceDue: number
  paymentMethod: string
  paymentStatus: string
  saleDate: Date
  notes: string | null
  items: SaleItem[]
  soldBy: {
    id: string
    name: string
  }
  branch: {
    id: string
    name: string
  } | null
}

interface SalesListProps {
  initialSales: Sale[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialSearch: string
  initialCustomerId: string
  initialStartDate: string
  initialEndDate: string
  customers: Array<{ id: string; name: string; phone: string; customerId: string }>
}

export default function SalesList({
  initialSales,
  initialTotal,
  initialPage,
  initialLimit,
  initialSearch,
  initialCustomerId,
  initialStartDate,
  initialEndDate,
  customers,
}: SalesListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [search, setSearch] = useState(initialSearch)
  const [customerId, setCustomerId] = useState(initialCustomerId)
  const [startDate, setStartDate] = useState(initialStartDate)
  const [endDate, setEndDate] = useState(initialEndDate)
  const [viewingSale, setViewingSale] = useState<Sale | null>(null)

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
    params.set('page', '1') // Reset to first page on filter change

    startTransition(() => {
      router.push(`?${params.toString()}`)
    })
  }

  const handleSearch = (value: string) => {
    setSearch(value)
    updateFilters({ search: value })
  }

  const handleCustomerChange = (value: string) => {
    setCustomerId(value)
    updateFilters({ customerId: value })
  }

  const handleStartDateChange = (value: string) => {
    setStartDate(value)
    updateFilters({ startDate: value })
  }

  const handleEndDateChange = (value: string) => {
    setEndDate(value)
    updateFilters({ endDate: value })
  }

  const getPaymentStatusBadge = (status: string) => {
    const variants: Record<string, 'success' | 'warning' | 'destructive'> = {
      PAID: 'success',
      PARTIAL: 'warning',
      PENDING: 'warning',
      OVERDUE: 'destructive',
    }
    return <Badge variant={variants[status] || 'primary'}>{status}</Badge>
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Input
                type="text"
                placeholder="Search by invoice number, customer name or phone..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                icon={<Search className="w-4 h-4 text-gray-500" />}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Customer</label>
              <select
                value={customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
              >
                <option value="">All Customers</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} ({customer.customerId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date Range</label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="flex-1"
                />
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="flex-1"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sales Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Sales ({initialTotal} {initialTotal === 1 ? 'sale' : 'sales'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : initialSales.length === 0 ? (
            <div className="text-center py-12">
              <Receipt className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No sales found</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Sold By</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialSales.map((sale) => (
                      <TableRow key={sale.id}>
                        <TableCell>
                          <div className="font-medium text-gray-900">{sale.invoiceNumber}</div>
                        </TableCell>
                        <TableCell>
                          {sale.customer ? (
                            <div>
                              <div className="font-medium">{sale.customer.name}</div>
                              <div className="text-xs text-gray-500">{sale.customer.phone}</div>
                            </div>
                          ) : (
                            <span className="text-gray-400">Walk-in</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(sale.saleDate), 'MMM dd, yyyy HH:mm')}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {sale.items.length} {sale.items.length === 1 ? 'item' : 'items'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold text-gray-900">
                            SLL {sale.totalAmount.toLocaleString()}
                          </div>
                          {sale.discount > 0 && (
                            <div className="text-xs text-gray-500">
                              Discount: SLL {sale.discount.toLocaleString()}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {getPaymentStatusBadge(sale.paymentStatus)}
                            <div className="text-xs text-gray-500">{sale.paymentMethod}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">{sale.soldBy.name}</div>
                          {sale.branch && (
                            <div className="text-xs text-gray-500">{sale.branch.name}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewingSale(sale)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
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

      {/* Sale Details Modal */}
      {viewingSale && (
        <Modal
          isOpen={!!viewingSale}
          onClose={() => setViewingSale(null)}
          title={`Invoice: ${viewingSale.invoiceNumber}`}
          size="lg"
        >
          <SaleDetails sale={viewingSale} />
        </Modal>
      )}
    </div>
  )
}

