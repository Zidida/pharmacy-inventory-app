'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { Search, Plus, Minus, Trash2, ShoppingCart, User, Receipt, X } from 'lucide-react'
import { Modal } from '@/components/ui/modal'

interface Medication {
  id: string
  name: string
  strength: string
  form: string
  sellingPrice: number
  sku: string
  barcode: string | null
  stock: number
  batches: Array<{
    id: string
    batchNumber: string
    quantity: number
    expiryDate: Date
  }>
}

interface Customer {
  id: string
  name: string
  phone: string
  customerId: string
}

interface CartItem {
  medicationId: string
  medication: Medication
  batchId?: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

interface POSInterfaceProps {
  medications: Medication[]
  customers: Customer[]
}

export default function POSInterface({ medications, customers }: POSInterfaceProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'MOBILE_MONEY' | 'CARD' | 'INSURANCE'>('CASH')
  const [discount, setDiscount] = useState(0)
  const [notes, setNotes] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')

  // Filter medications based on search
  const filteredMedications = medications.filter(med =>
    med.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    med.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (med.barcode && med.barcode.toLowerCase().includes(searchQuery.toLowerCase()))
  ).slice(0, 20) // Limit to 20 results for performance

  const addToCart = (medication: Medication) => {
    const existingItem = cart.find(item => item.medicationId === medication.id && !item.batchId)
    
    if (existingItem) {
      // Increase quantity if already in cart
      if (existingItem.quantity < medication.stock) {
        setCart(cart.map(item =>
          item.medicationId === medication.id && !item.batchId
            ? {
                ...item,
                quantity: item.quantity + 1,
                totalPrice: (item.quantity + 1) * item.unitPrice,
              }
            : item
        ))
      }
    } else {
      // Add new item to cart
      const bestBatch = medication.batches[0] // FIFO - first batch (earliest expiry)
      setCart([
        ...cart,
        {
          medicationId: medication.id,
          medication,
          batchId: bestBatch?.id,
          quantity: 1,
          unitPrice: medication.sellingPrice,
          totalPrice: medication.sellingPrice,
        },
      ])
    }
  }

  const updateCartItemQuantity = (index: number, delta: number) => {
    const item = cart[index]
    const newQuantity = item.quantity + delta
    
    if (newQuantity <= 0) {
      removeFromCart(index)
      return
    }

    if (newQuantity > item.medication.stock) {
      setError(`Cannot add more. Only ${item.medication.stock} available in stock.`)
      return
    }

    setCart(cart.map((cartItem, i) =>
      i === index
        ? {
            ...cartItem,
            quantity: newQuantity,
            totalPrice: newQuantity * cartItem.unitPrice,
          }
        : cartItem
    ))
  }

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index))
  }

  const calculateSubtotal = () => {
    return cart.reduce((sum, item) => sum + item.totalPrice, 0)
  }

  const calculateTotal = () => {
    const subtotal = calculateSubtotal()
    return Math.max(0, subtotal - discount)
  }

  const handleCheckout = async () => {
    if (cart.length === 0) {
      setError('Cart is empty. Add items to proceed.')
      return
    }

    setIsProcessing(true)
    setError('')

    try {
      const subtotal = calculateSubtotal()
      const totalAmount = calculateTotal()

      const response = await fetch('/api/sales', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customerId: selectedCustomer?.id,
          items: cart.map(item => ({
            medicationId: item.medicationId,
            batchId: item.batchId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
          subtotal,
          discount,
          tax: 0, // Can be added later
          totalAmount,
          paymentMethod,
          notes: notes || undefined,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to process sale')
      }

      const result = await response.json()
      
      // Clear cart and reset form
      setCart([])
      setSelectedCustomer(null)
      setDiscount(0)
      setNotes('')
      setSearchQuery('')
      
      // Show success and refresh
      alert(`Sale completed successfully! Invoice: ${result.sale.invoiceNumber}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex-1 flex gap-4 p-6 overflow-hidden min-h-0">
        {/* Left Side - Product Search & List */}
        <div className="w-1/2 flex flex-col gap-4 overflow-hidden">
          <Card className="flex-shrink-0">
            <CardContent className="pt-6">
              <Input
                type="text"
                placeholder="Search medications by name, SKU, or barcode..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                icon={<Search className="w-4 h-4 text-gray-500" />}
              />
            </CardContent>
          </Card>

          <Card className="flex-1 overflow-hidden flex flex-col">
            <CardHeader>
              <CardTitle>Products ({filteredMedications.length})</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto">
              {filteredMedications.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500">No medications found</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {filteredMedications.map((medication) => (
                    <button
                      key={medication.id}
                      onClick={() => addToCart(medication)}
                      disabled={medication.stock === 0}
                      className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-teal-500 transition-all text-left disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">{medication.name}</div>
                          <div className="text-sm text-gray-500">
                            {medication.strength} {medication.form} • {medication.sku}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-lg font-semibold text-teal-600">
                              SLL {medication.sellingPrice.toLocaleString()}
                            </span>
                            <Badge variant={medication.stock > 10 ? 'success' : 'warning'}>
                              Stock: {medication.stock}
                            </Badge>
                          </div>
                        </div>
                        <Plus className="w-5 h-5 text-teal-600 flex-shrink-0 ml-2" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Side - Cart & Checkout */}
        <div className="w-1/2 flex flex-col gap-4 overflow-hidden">
          <Card className="flex-1 overflow-hidden flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" />
                Cart ({cart.length} {cart.length === 1 ? 'item' : 'items'})
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto">
              {error && <ErrorMessage message={error} />}
              
              {cart.length === 0 ? (
                <div className="text-center py-12">
                  <ShoppingCart className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">Cart is empty</p>
                  <p className="text-sm text-gray-400 mt-2">Search and add medications to start</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item, index) => (
                    <div key={index} className="p-4 border border-gray-200 rounded-lg bg-gray-50">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">{item.medication.name}</div>
                          <div className="text-sm text-gray-500">
                            {item.medication.strength} {item.medication.form}
                          </div>
                        </div>
                        <button
                          onClick={() => removeFromCart(index)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartItemQuantity(index, -1)}
                          >
                            <Minus className="w-4 h-4" />
                          </Button>
                          <span className="w-12 text-center font-medium">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateCartItemQuantity(index, 1)}
                            disabled={item.quantity >= item.medication.stock}
                          >
                            <Plus className="w-4 h-4" />
                          </Button>
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-gray-500">SLL {item.unitPrice.toLocaleString()} × {item.quantity}</div>
                          <div className="font-semibold text-gray-900">
                            SLL {item.totalPrice.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Checkout Section */}
          <Card className="flex-shrink-0">
            <CardContent className="pt-6 space-y-4">
              {/* Customer Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Customer (Optional)
                </label>
                {selectedCustomer ? (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <div className="font-medium">{selectedCustomer.name}</div>
                      <div className="text-sm text-gray-500">{selectedCustomer.phone}</div>
                    </div>
                    <button
                      onClick={() => setSelectedCustomer(null)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setShowCustomerModal(true)}
                  >
                    <User className="w-4 h-4 mr-2" />
                    Select Customer
                  </Button>
                )}
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                >
                  <option value="CASH">Cash</option>
                  <option value="MOBILE_MONEY">Mobile Money</option>
                  <option value="CARD">Card</option>
                  <option value="INSURANCE">Insurance</option>
                </select>
              </div>

              {/* Discount */}
              <Input
                label="Discount (SLL)"
                type="number"
                step="0.01"
                min="0"
                value={discount.toString()}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
              />

              {/* Notes */}
              <Input
                label="Notes (Optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              {/* Totals */}
              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal:</span>
                  <span className="font-medium">SLL {calculateSubtotal().toLocaleString()}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Discount:</span>
                    <span className="text-red-600">- SLL {discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold border-t pt-2">
                  <span>Total:</span>
                  <span className="text-teal-600">SLL {calculateTotal().toLocaleString()}</span>
                </div>
              </div>

              {/* Checkout Button */}
              <Button
                variant="primary"
                className="w-full"
                onClick={handleCheckout}
                disabled={cart.length === 0 || isProcessing}
                isLoading={isProcessing}
              >
                <Receipt className="w-4 h-4 mr-2" />
                {isProcessing ? 'Processing...' : 'Complete Sale'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Customer Selection Modal */}
      <CustomerSelectionModal
        isOpen={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        customers={customers}
        onSelect={(customer) => {
          setSelectedCustomer(customer)
          setShowCustomerModal(false)
        }}
      />
    </div>
  )
}

// Customer Selection Modal Component
function CustomerSelectionModal({
  isOpen,
  onClose,
  customers,
  onSelect,
}: {
  isOpen: boolean
  onClose: () => void
  customers: Customer[]
  onSelect: (customer: Customer) => void
}) {
  const [searchQuery, setSearchQuery] = useState('')

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.customerId.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Select Customer"
      size="lg"
    >
      <div className="space-y-4">
        <Input
          type="text"
          placeholder="Search customers by name, phone, or ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          icon={<Search className="w-4 h-4 text-gray-500" />}
        />
        <div className="max-h-96 overflow-y-auto space-y-2">
          {filteredCustomers.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No customers found
            </div>
          ) : (
            filteredCustomers.map((customer) => (
              <button
                key={customer.id}
                onClick={() => onSelect(customer)}
                className="w-full p-3 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-teal-500 transition-all text-left"
              >
                <div className="font-medium text-gray-900">{customer.name}</div>
                <div className="text-sm text-gray-500">{customer.phone} • {customer.customerId}</div>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  )
}

