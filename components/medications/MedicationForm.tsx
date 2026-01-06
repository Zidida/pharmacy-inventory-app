'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'

const medicationFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  genericName: z.string().optional(),
  brand: z.string().optional(),
  description: z.string().optional(),
  medicationType: z.enum(['PRESCRIPTION', 'OVER_THE_COUNTER', 'CONTROLLED_SUBSTANCE', 'MEDICAL_SUPPLY', 'VACCINE', 'DIAGNOSTIC']),
  category: z.string().min(1, 'Category is required'),
  therapeuticClass: z.string().min(1, 'Therapeutic class is required'),
  form: z.string().min(1, 'Form is required'),
  strength: z.string().min(1, 'Strength is required'),
  ndcCode: z.string().optional(),
  requiresPrescription: z.boolean(),
  costPrice: z.string().transform(val => parseFloat(val)),
  sellingPrice: z.string().transform(val => parseFloat(val)),
  sku: z.string().min(1, 'SKU is required'),
  barcode: z.string().optional(),
  minStockLevel: z.string().transform(val => parseInt(val)),
  maxStockLevel: z.string().transform(val => parseInt(val)),
  reorderPoint: z.string().transform(val => parseInt(val)),
  supplierId: z.string().optional(),
})

type MedicationFormData = z.infer<typeof medicationFormSchema>

interface MedicationFormProps {
  medication?: {
    id: string
    name: string
    genericName: string | null
    brand: string | null
    description: string | null
    medicationType: string
    category: string
    therapeuticClass: string
    form: string
    strength: string
    ndcCode: string | null
    requiresPrescription: boolean
    costPrice: number
    sellingPrice: number
    sku: string
    barcode: string | null
    minStockLevel: number
    maxStockLevel: number
    reorderPoint: number
    supplierId: string | null
  }
  suppliers: Array<{ id: string; name: string }>
  onSuccess: () => void
  onCancel: () => void
}

export function MedicationForm({ medication, suppliers, onSuccess, onCancel }: MedicationFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<MedicationFormData>({
    resolver: zodResolver(medicationFormSchema),
    defaultValues: medication ? {
      name: medication.name,
      genericName: medication.genericName || '',
      brand: medication.brand || '',
      description: medication.description || '',
      medicationType: medication.medicationType as any,
      category: medication.category,
      therapeuticClass: medication.therapeuticClass,
      form: medication.form,
      strength: medication.strength,
      ndcCode: medication.ndcCode || '',
      requiresPrescription: medication.requiresPrescription,
      costPrice: medication.costPrice.toString(),
      sellingPrice: medication.sellingPrice.toString(),
      sku: medication.sku,
      barcode: medication.barcode || '',
      minStockLevel: medication.minStockLevel.toString(),
      maxStockLevel: medication.maxStockLevel.toString(),
      reorderPoint: medication.reorderPoint.toString(),
      supplierId: medication.supplierId || '',
    } : {
      medicationType: 'PRESCRIPTION',
      requiresPrescription: true,
      costPrice: '0',
      sellingPrice: '0',
      minStockLevel: '10',
      maxStockLevel: '100',
      reorderPoint: '15',
    }
  })

  const onSubmit = async (data: MedicationFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      const url = medication 
        ? `/api/medications/${medication.id}`
        : '/api/medications'
      
      const method = medication ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to save medication')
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Medication Name *"
          {...register('name')}
          error={errors.name?.message}
        />
        <Input
          label="Generic Name"
          {...register('genericName')}
          error={errors.genericName?.message}
        />
        <Input
          label="Brand"
          {...register('brand')}
          error={errors.brand?.message}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Medication Type *
          </label>
          <select
            {...register('medicationType')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="PRESCRIPTION">Prescription</option>
            <option value="OVER_THE_COUNTER">Over the Counter</option>
            <option value="CONTROLLED_SUBSTANCE">Controlled Substance</option>
            <option value="MEDICAL_SUPPLY">Medical Supply</option>
            <option value="VACCINE">Vaccine</option>
            <option value="DIAGNOSTIC">Diagnostic</option>
          </select>
          {errors.medicationType && (
            <p className="mt-1.5 text-sm text-red-600">{errors.medicationType.message}</p>
          )}
        </div>
        <Input
          label="Category *"
          {...register('category')}
          placeholder="e.g., Antibiotics, Analgesics"
          error={errors.category?.message}
        />
        <Input
          label="Therapeutic Class *"
          {...register('therapeuticClass')}
          placeholder="e.g., Beta-blockers, NSAIDs"
          error={errors.therapeuticClass?.message}
        />
        <Input
          label="Form *"
          {...register('form')}
          placeholder="e.g., Tablet, Syrup, Injection"
          error={errors.form?.message}
        />
        <Input
          label="Strength *"
          {...register('strength')}
          placeholder="e.g., 500mg, 10mg/ml"
          error={errors.strength?.message}
        />
        <Input
          label="SKU *"
          {...register('sku')}
          error={errors.sku?.message}
          disabled={!!medication}
          helperText={medication ? "SKU cannot be changed" : "Unique stock keeping unit"}
        />
        <Input
          label="Barcode"
          {...register('barcode')}
          error={errors.barcode?.message}
        />
        <Input
          label="NDC Code"
          {...register('ndcCode')}
          error={errors.ndcCode?.message}
        />
        {suppliers.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Supplier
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
          </div>
        )}
        <div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              {...register('requiresPrescription')}
              className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
            />
            <span className="text-sm font-medium text-gray-700">Requires Prescription</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
        <Input
          label="Cost Price (SLL) *"
          type="number"
          step="0.01"
          {...register('costPrice')}
          error={errors.costPrice?.message}
        />
        <Input
          label="Selling Price (SLL) *"
          type="number"
          step="0.01"
          {...register('sellingPrice')}
          error={errors.sellingPrice?.message}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
        <Input
          label="Min Stock Level *"
          type="number"
          {...register('minStockLevel')}
          error={errors.minStockLevel?.message}
        />
        <Input
          label="Max Stock Level *"
          type="number"
          {...register('maxStockLevel')}
          error={errors.maxStockLevel?.message}
        />
        <Input
          label="Reorder Point *"
          type="number"
          {...register('reorderPoint')}
          error={errors.reorderPoint?.message}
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
          {medication ? 'Update' : 'Create'} Medication
        </Button>
      </div>
    </form>
  )
}

