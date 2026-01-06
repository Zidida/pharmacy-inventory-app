'use client'

import { useState } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { Plus, Trash2, Calendar } from 'lucide-react'
import { format } from 'date-fns'

const prescriptionItemSchema = z.object({
  medicationId: z.string().min(1, 'Medication is required'),
  dosage: z.string().min(1, 'Dosage is required'),
  quantity: z.string().transform(val => {
    const num = parseInt(val)
    if (isNaN(num) || num <= 0) {
      throw new Error('Quantity must be a positive number')
    }
    return num
  }),
  duration: z.string().min(1, 'Duration is required'),
  instructions: z.string().optional(),
})

const prescriptionFormSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  prescriberName: z.string().min(1, 'Prescriber name is required'),
  prescriberLicense: z.string().optional(),
  diagnosis: z.string().optional(),
  issueDate: z.string().min(1, 'Issue date is required'),
  expiryDate: z.string().min(1, 'Expiry date is required'),
  items: z.array(prescriptionItemSchema).min(1, 'At least one medication item is required'),
}).refine((data) => {
  const issueDate = new Date(data.issueDate)
  const expiryDate = new Date(data.expiryDate)
  return expiryDate > issueDate
}, {
  message: 'Expiry date must be after issue date',
  path: ['expiryDate']
})

type PrescriptionFormData = z.infer<typeof prescriptionFormSchema>

interface PrescriptionFormProps {
  prescription?: {
    id: string
    prescriptionNumber: string
    customer: {
      id: string
      name: string
      phone: string
      customerId: string
    }
    prescriberName: string
    prescriberLicense: string | null
    diagnosis: string | null
    issueDate: Date
    expiryDate: Date
    items: Array<{
      id: string
      medication: {
        id: string
        name: string
        strength: string
        form: string
      }
      dosage: string
      quantity: number
      duration: string
      instructions: string | null
    }>
  } | null
  customers: Array<{ id: string; name: string; phone: string; customerId: string }>
  medications: Array<{ id: string; name: string; strength: string; form: string; requiresPrescription: boolean }>
  onSuccess: () => void
  onCancel: () => void
  readOnly?: boolean
}

export function PrescriptionForm({ 
  prescription, 
  customers, 
  medications, 
  onSuccess, 
  onCancel,
  readOnly = false 
}: PrescriptionFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PrescriptionFormData>({
    resolver: zodResolver(prescriptionFormSchema),
    defaultValues: prescription ? {
      customerId: prescription.customer.id,
      prescriberName: prescription.prescriberName,
      prescriberLicense: prescription.prescriberLicense || '',
      diagnosis: prescription.diagnosis || '',
      issueDate: format(prescription.issueDate, 'yyyy-MM-dd'),
      expiryDate: format(prescription.expiryDate, 'yyyy-MM-dd'),
      items: prescription.items.map(item => ({
        medicationId: item.medication.id,
        dosage: item.dosage,
        quantity: item.quantity.toString(),
        duration: item.duration,
        instructions: item.instructions || '',
      }))
    } : {
      customerId: '',
      prescriberName: '',
      prescriberLicense: '',
      diagnosis: '',
      issueDate: format(new Date(), 'yyyy-MM-dd'),
      expiryDate: format(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'), // Default 30 days from now
      items: [{ medicationId: '', dosage: '', quantity: '1', duration: '', instructions: '' }]
    }
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items'
  })

  const onSubmit = async (data: PrescriptionFormData) => {
    if (readOnly) {
      onCancel()
      return
    }

    setIsSubmitting(true)
    setError('')

    try {
      const payload = {
        ...data,
        items: data.items.map(item => ({
          medicationId: item.medicationId,
          dosage: item.dosage,
          quantity: item.quantity,
          duration: item.duration,
          instructions: item.instructions || undefined,
        }))
      }

      const response = await fetch('/api/prescriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to create prescription')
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
            Customer *
          </label>
          <select
            {...register('customerId')}
            disabled={readOnly}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-900"
          >
            <option value="">Select Customer</option>
            {customers.map(customer => (
              <option key={customer.id} value={customer.id}>
                {customer.name} ({customer.customerId}) - {customer.phone}
              </option>
            ))}
          </select>
          {errors.customerId && (
            <p className="mt-1.5 text-sm text-red-600">{errors.customerId.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Prescriber Name *"
            {...register('prescriberName')}
            error={errors.prescriberName?.message}
            disabled={readOnly}
          />
          <Input
            label="Prescriber License"
            {...register('prescriberLicense')}
            error={errors.prescriberLicense?.message}
            disabled={readOnly}
          />
        </div>

        <Input
          label="Diagnosis"
          {...register('diagnosis')}
          error={errors.diagnosis?.message}
          disabled={readOnly}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <Calendar className="w-4 h-4 inline mr-1" />
              Issue Date *
            </label>
            <Input
              type="date"
              {...register('issueDate')}
              error={errors.issueDate?.message}
              disabled={readOnly}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <Calendar className="w-4 h-4 inline mr-1" />
              Expiry Date *
            </label>
            <Input
              type="date"
              {...register('expiryDate')}
              error={errors.expiryDate?.message}
              disabled={readOnly}
            />
          </div>
        </div>
      </div>

      {/* Prescription Items */}
      <div className="space-y-4 pt-4 border-t">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Medication Items</h3>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ medicationId: '', dosage: '', quantity: '1', duration: '', instructions: '' })}
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Medication
            </Button>
          )}
        </div>

        {errors.items && (
          <p className="text-sm text-red-600">{errors.items.message}</p>
        )}

        <div className="space-y-4">
          {fields.map((field, index) => (
            <div key={field.id} className="p-4 border border-gray-200 rounded-lg bg-gray-50">
              <div className="flex items-start justify-between mb-4">
                <h4 className="font-medium text-gray-900">Item {index + 1}</h4>
                {!readOnly && fields.length > 1 && (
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

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Medication *
                  </label>
                  <select
                    {...register(`items.${index}.medicationId`)}
                    disabled={readOnly}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-900"
                  >
                    <option value="">Select Medication</option>
                    {medications.map(medication => (
                      <option key={medication.id} value={medication.id}>
                        {medication.name} {medication.strength} ({medication.form})
                      </option>
                    ))}
                  </select>
                  {errors.items?.[index]?.medicationId && (
                    <p className="mt-1.5 text-sm text-red-600">
                      {errors.items[index]?.medicationId?.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Dosage *"
                    placeholder="e.g., 500mg twice daily"
                    {...register(`items.${index}.dosage`)}
                    error={errors.items?.[index]?.dosage?.message}
                    disabled={readOnly}
                  />
                  <Input
                    label="Quantity *"
                    type="number"
                    step="1"
                    min="1"
                    {...register(`items.${index}.quantity`)}
                    error={errors.items?.[index]?.quantity?.message}
                    disabled={readOnly}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Duration *"
                    placeholder="e.g., 7 days"
                    {...register(`items.${index}.duration`)}
                    error={errors.items?.[index]?.duration?.message}
                    disabled={readOnly}
                  />
                  <Input
                    label="Instructions"
                    placeholder="Special instructions for the patient"
                    {...register(`items.${index}.instructions`)}
                    error={errors.items?.[index]?.instructions?.message}
                    disabled={readOnly}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {readOnly ? 'Close' : 'Cancel'}
        </Button>
        {!readOnly && (
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || fields.length === 0}
            isLoading={isSubmitting}
          >
            {prescription ? 'Update Prescription' : 'Create Prescription'}
          </Button>
        )}
      </div>
    </form>
  )
}

