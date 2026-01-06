'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'

const adjustmentFormSchema = z.object({
  medicationId: z.string().min(1, 'Medication is required'),
  batchId: z.string().optional(),
  transactionType: z.enum(['ADJUSTMENT', 'TRANSFER', 'DAMAGE', 'RETURN']),
  quantity: z.string().transform(val => {
    const num = parseFloat(val)
    if (isNaN(num) || num === 0) {
      throw new Error('Quantity cannot be zero')
    }
    return num
  }),
  reason: z.string().min(1, 'Reason is required'),
  notes: z.string().optional(),
})

type AdjustmentFormData = z.infer<typeof adjustmentFormSchema>

interface InventoryAdjustmentFormProps {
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
  onSuccess: () => void
  onCancel: () => void
}

export default function InventoryAdjustmentForm({
  medications,
  onSuccess,
  onCancel
}: InventoryAdjustmentFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [selectedMedication, setSelectedMedication] = useState<string>('')

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue
  } = useForm<AdjustmentFormData>({
    resolver: zodResolver(adjustmentFormSchema),
    defaultValues: {
      transactionType: 'ADJUSTMENT'
    }
  })

  const selectedMedId = watch('medicationId')
  const transactionType = watch('transactionType')

  useEffect(() => {
    setSelectedMedication(selectedMedId || '')
    setValue('batchId', '') // Reset batch when medication changes
  }, [selectedMedId, setValue])

  const selectedMed = medications.find(m => m.id === selectedMedId)
  const availableBatches = selectedMed?.batches || []

  const onSubmit = async (data: AdjustmentFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      const response = await fetch('/api/inventory/adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...data,
          quantity: Number(data.quantity)
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to adjust inventory')
      }

      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsSubmitting(false)
    }
  }

  const getQuantityHelperText = () => {
    if (transactionType === 'RETURN' || transactionType === 'ADJUSTMENT') {
      return 'Use positive for increase, negative for decrease'
    }
    if (transactionType === 'DAMAGE') {
      return 'Enter positive value (will be deducted)'
    }
    if (transactionType === 'TRANSFER') {
      return 'Enter quantity to transfer'
    }
    return ''
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && <ErrorMessage message={error} />}

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Medication *
          </label>
          <select
            {...register('medicationId')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">Select Medication</option>
            {medications.map(med => (
              <option key={med.id} value={med.id}>
                {med.name} ({med.sku})
              </option>
            ))}
          </select>
          {errors.medicationId && (
            <p className="mt-1.5 text-sm text-red-600">{errors.medicationId.message}</p>
          )}
        </div>

        {availableBatches.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Batch (Optional)
            </label>
            <select
              {...register('batchId')}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
            >
              <option value="">All Batches (FIFO)</option>
              {availableBatches.map(batch => (
                <option key={batch.id} value={batch.id}>
                  {batch.batchNumber} (Stock: {batch.currentStock})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Transaction Type *
          </label>
          <select
            {...register('transactionType')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="ADJUSTMENT">Adjustment</option>
            <option value="DAMAGE">Damage/Loss</option>
            <option value="RETURN">Return</option>
            <option value="TRANSFER">Transfer</option>
          </select>
          {errors.transactionType && (
            <p className="mt-1.5 text-sm text-red-600">{errors.transactionType.message}</p>
          )}
        </div>

        <Input
          label="Quantity *"
          type="number"
          step="1"
          {...register('quantity')}
          error={errors.quantity?.message}
          helperText={getQuantityHelperText()}
        />

        <Input
          label="Reason *"
          placeholder="e.g., Physical count adjustment, Damaged goods, etc."
          {...register('reason')}
          error={errors.reason?.message}
        />

        <Input
          label="Notes (Optional)"
          placeholder="Additional notes..."
          {...register('notes')}
          error={errors.notes?.message}
        />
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
          disabled={isSubmitting}
          isLoading={isSubmitting}
        >
          Adjust Stock
        </Button>
      </div>
    </form>
  )
}

