'use client'

import { useState, useEffect } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { Plus, Trash2, Calculator } from 'lucide-react'

const lineItemSchema = z.object({
  medicationId: z.string().min(1, 'Medication is required'),
  quantity: z.string().transform(val => {
    const num = parseInt(val)
    if (isNaN(num) || num <= 0) {
      throw new Error('Quantity must be a positive number')
    }
    return num
  }),
  unitCost: z.string().transform(val => {
    const num = parseFloat(val)
    if (isNaN(num) || num <= 0) {
      throw new Error('Unit cost must be a positive number')
    }
    return num
  }),
})

const purchaseOrderFormSchema = z.object({
  supplierId: z.string().min(1, 'Supplier is required'),
  expectedDate: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(lineItemSchema).min(1, 'At least one item is required'),
})

type PurchaseOrderFormData = z.infer<typeof purchaseOrderFormSchema>

interface PurchaseOrderFormProps {
  suppliers: Array<{ id: string; name: string }>
  onSuccess: () => void
  onCancel: () => void
}

export function PurchaseOrderForm({ suppliers, onSuccess, onCancel }: PurchaseOrderFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [medications, setMedications] = useState<Array<{ id: string; name: string; sku: string; costPrice: number }>>([])
  const [loadingMedications, setLoadingMedications] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
    setValue
  } = useForm<PurchaseOrderFormData>({
    resolver: zodResolver(purchaseOrderFormSchema),
    defaultValues: {
      items: [{ medicationId: '', quantity: '1', unitCost: '0' }]
    }
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items'
  })

  const selectedSupplierId = watch('supplierId')
  const items = watch('items')

  // Load medications when supplier changes
  useEffect(() => {
    if (selectedSupplierId) {
      setLoadingMedications(true)
      fetch('/api/medications?limit=1000')
        .then(res => res.json())
        .then(data => {
          setMedications(data.medications || [])
          setLoadingMedications(false)
        })
        .catch(() => {
          setMedications([])
          setLoadingMedications(false)
        })
    } else {
      setMedications([])
    }
  }, [selectedSupplierId])

  // Calculate totals
  const calculateItemTotal = (index: number) => {
    const item = items[index]
    if (!item) return 0
    const qty = parseInt(item.quantity || '0')
    const cost = parseFloat(item.unitCost || '0')
    return qty * cost
  }

  const calculateGrandTotal = () => {
    return items.reduce((sum, item, index) => {
      return sum + calculateItemTotal(index)
    }, 0)
  }

  // Auto-fill unit cost from medication
  const handleMedicationChange = (index: number, medicationId: string) => {
    const medication = medications.find(m => m.id === medicationId)
    if (medication) {
      setValue(`items.${index}.unitCost`, medication.costPrice.toString())
    }
  }

  const onSubmit = async (data: PurchaseOrderFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      const payload = {
        ...data,
        items: data.items.map(item => ({
          medicationId: item.medicationId,
          quantity: item.quantity,
          unitCost: item.unitCost
        }))
      }

      const response = await fetch('/api/purchase-orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to create purchase order')
      }

      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && <ErrorMessage message={error} />}

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Supplier *
          </label>
          <select
            {...register('supplierId')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">Select Supplier</option>
            {suppliers.map(supplier => (
              <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
            ))}
          </select>
          {errors.supplierId && (
            <p className="mt-1.5 text-sm text-red-600">{errors.supplierId.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Expected Delivery Date"
            type="date"
            {...register('expectedDate')}
            error={errors.expectedDate?.message}
          />
        </div>

        <Input
          label="Notes (Optional)"
          {...register('notes')}
          error={errors.notes?.message}
        />
      </div>

      {/* Line Items */}
      <div className="space-y-4 pt-4 border-t">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Order Items</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append({ medicationId: '', quantity: '1', unitCost: '0' })}
            disabled={!selectedSupplierId || loadingMedications}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Item
          </Button>
        </div>

        {errors.items && (
          <p className="text-sm text-red-600">{errors.items.message}</p>
        )}

        <div className="space-y-4">
          {fields.map((field, index) => (
            <div key={field.id} className="p-4 border border-gray-200 rounded-lg bg-gray-50">
              <div className="flex items-start justify-between mb-4">
                <h4 className="font-medium text-gray-900">Item {index + 1}</h4>
                {fields.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(index)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Medication *
                  </label>
                  <select
                    {...register(`items.${index}.medicationId`)}
                    onChange={(e) => {
                      register(`items.${index}.medicationId`).onChange(e)
                      handleMedicationChange(index, e.target.value)
                    }}
                    disabled={loadingMedications || !selectedSupplierId}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-gray-100 text-gray-900"
                  >
                    <option value="">Select Medication</option>
                    {medications.map(medication => (
                      <option key={medication.id} value={medication.id}>
                        {medication.name} ({medication.sku})
                      </option>
                    ))}
                  </select>
                  {errors.items?.[index]?.medicationId && (
                    <p className="mt-1.5 text-sm text-red-600">
                      {errors.items[index]?.medicationId?.message}
                    </p>
                  )}
                </div>

                <Input
                  label="Quantity *"
                  type="number"
                  step="1"
                  min="1"
                  {...register(`items.${index}.quantity`)}
                  error={errors.items?.[index]?.quantity?.message}
                />

                <div>
                  <Input
                    label="Unit Cost (SLL) *"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register(`items.${index}.unitCost`)}
                    error={errors.items?.[index]?.unitCost?.message}
                  />
                  <div className="mt-2 text-sm font-medium text-gray-700">
                    Total: SLL {calculateItemTotal(index).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Grand Total */}
        <div className="pt-4 border-t">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-teal-600" />
              <span className="text-lg font-semibold text-gray-900">Grand Total:</span>
            </div>
            <span className="text-2xl font-bold text-teal-600">
              SLL {calculateGrandTotal().toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting || fields.length === 0}
          isLoading={isSubmitting}
        >
          Create Purchase Order
        </Button>
      </div>
    </form>
  )
}

