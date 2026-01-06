'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { format } from 'date-fns'
import { User, Calendar, Receipt, Package } from 'lucide-react'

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

interface SaleDetailsProps {
  sale: Sale
}

export default function SaleDetails({ sale }: SaleDetailsProps) {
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
      {/* Sale Information */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Calendar className="w-4 h-4" />
                Sale Date
              </div>
              <div className="font-medium">
                {format(new Date(sale.saleDate), 'MMMM dd, yyyy HH:mm')}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <User className="w-4 h-4" />
                Sold By
              </div>
              <div className="font-medium">{sale.soldBy.name}</div>
              {sale.branch && (
                <div className="text-sm text-gray-500">{sale.branch.name}</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Customer Information */}
      {sale.customer && (
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold text-gray-900 mb-3">Customer Information</h3>
            <div className="space-y-1">
              <div><span className="font-medium">Name:</span> {sale.customer.name}</div>
              <div><span className="font-medium">Phone:</span> {sale.customer.phone}</div>
              <div><span className="font-medium">ID:</span> {sale.customer.customerId}</div>
            </div>
            {sale.prescription && (
              <div className="mt-3 pt-3 border-t">
                <div><span className="font-medium">Prescription:</span> {sale.prescription.prescriptionNumber}</div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Items */}
      <Card>
        <CardContent className="pt-6">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Package className="w-5 h-5" />
            Items ({sale.items.length})
          </h3>
          <div className="space-y-3">
            {sale.items.map((item, index) => (
              <div key={index} className="p-3 border border-gray-200 rounded-lg">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-medium">{item.medication.name}</div>
                    <div className="text-sm text-gray-500">
                      {item.medication.strength} {item.medication.form}
                    </div>
                    {item.batch && (
                      <div className="text-xs text-gray-400 mt-1">
                        Batch: {item.batch.batchNumber}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500">
                      {item.quantity} × SLL {item.unitPrice.toLocaleString()}
                    </div>
                    <div className="font-semibold">
                      SLL {item.totalPrice.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Payment Summary */}
      <Card>
        <CardContent className="pt-6">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Payment Summary
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal:</span>
              <span className="font-medium">SLL {sale.subtotal.toLocaleString()}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">Discount:</span>
                <span className="text-red-600">- SLL {sale.discount.toLocaleString()}</span>
              </div>
            )}
            {sale.tax > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-600">Tax:</span>
                <span className="font-medium">SLL {sale.tax.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-2 text-lg font-bold">
              <span>Total:</span>
              <span className="text-teal-600">SLL {sale.totalAmount.toLocaleString()}</span>
            </div>
            <div className="flex justify-between pt-2 border-t">
              <span className="text-gray-600">Payment Method:</span>
              <span className="font-medium">{sale.paymentMethod.replace('_', ' ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Payment Status:</span>
              {getPaymentStatusBadge(sale.paymentStatus)}
            </div>
            {sale.balanceDue > 0 && (
              <div className="flex justify-between text-red-600 font-medium">
                <span>Balance Due:</span>
                <span>SLL {sale.balanceDue.toLocaleString()}</span>
              </div>
            )}
          </div>
          {sale.notes && (
            <div className="mt-4 pt-4 border-t">
              <div className="text-sm text-gray-600">
                <span className="font-medium">Notes:</span> {sale.notes}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

