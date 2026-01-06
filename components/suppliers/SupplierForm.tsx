'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'

const supplierFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  contactPerson: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().min(1, 'Phone is required'),
  address: z.string().optional(),
  countryId: z.string().min(1, 'Country is required'),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  city: z.string().optional(),
  taxId: z.string().optional(),
  paymentTerms: z.string().default('NET_30'),
  specialties: z.string().optional(), // Comma-separated string
  rating: z.string().optional(),
  deliveryTime: z.string().optional(),
})

type SupplierFormData = z.infer<typeof supplierFormSchema>

interface SupplierFormProps {
  supplier?: {
    id: string
    name: string
    contactPerson: string | null
    email: string | null
    phone: string
    address: string | null
    countryId: string
    regionId: string | null
    districtId: string | null
    city: string | null
    taxId: string | null
    paymentTerms: string
    specialties: string[]
    rating: number | null
    deliveryTime: number | null
  }
  countries: Array<{ id: string; name: string }>
  onSuccess: () => void
  onCancel: () => void
}

export function SupplierForm({ supplier, countries, onSuccess, onCancel }: SupplierFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [regions, setRegions] = useState<Array<{ id: string; name: string }>>([])
  const [districts, setDistricts] = useState<Array<{ id: string; name: string }>>([])
  const [loadingRegions, setLoadingRegions] = useState(false)
  const [loadingDistricts, setLoadingDistricts] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    setValue
  } = useForm<SupplierFormData>({
    resolver: zodResolver(supplierFormSchema),
    defaultValues: supplier ? {
      name: supplier.name,
      contactPerson: supplier.contactPerson || '',
      email: supplier.email || '',
      phone: supplier.phone,
      address: supplier.address || '',
      countryId: supplier.countryId,
      regionId: supplier.regionId || '',
      districtId: supplier.districtId || '',
      city: supplier.city || '',
      taxId: supplier.taxId || '',
      paymentTerms: supplier.paymentTerms,
      specialties: supplier.specialties.join(', '),
      rating: supplier.rating?.toString() || '',
      deliveryTime: supplier.deliveryTime?.toString() || '',
    } : {
      paymentTerms: 'NET_30'
    }
  })

  const selectedCountryId = watch('countryId')
  const selectedRegionId = watch('regionId')

  // Load regions when country changes
  useEffect(() => {
    if (selectedCountryId) {
      setLoadingRegions(true)
      fetch(`/api/locations/regions?countryId=${selectedCountryId}`)
        .then(res => res.json())
        .then(data => {
          setRegions(data.regions || [])
          setLoadingRegions(false)
        })
        .catch(() => {
          setRegions([])
          setLoadingRegions(false)
        })
    } else {
      setRegions([])
      setDistricts([])
      setValue('regionId', '')
      setValue('districtId', '')
    }
  }, [selectedCountryId, setValue])

  // Load districts when region changes
  useEffect(() => {
    if (selectedRegionId) {
      setLoadingDistricts(true)
      fetch(`/api/locations/districts?regionId=${selectedRegionId}`)
        .then(res => res.json())
        .then(data => {
          setDistricts(data.districts || [])
          setLoadingDistricts(false)
        })
        .catch(() => {
          setDistricts([])
          setLoadingDistricts(false)
        })
    } else {
      setDistricts([])
      setValue('districtId', '')
    }
  }, [selectedRegionId, setValue])

  const onSubmit = async (data: SupplierFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      // Parse specialties from comma-separated string
      const specialties = data.specialties
        ? data.specialties.split(',').map(s => s.trim()).filter(s => s.length > 0)
        : []

      const payload = {
        ...data,
        specialties,
        rating: data.rating ? parseFloat(data.rating) : undefined,
        deliveryTime: data.deliveryTime ? parseInt(data.deliveryTime) : undefined,
        regionId: data.regionId || undefined,
        districtId: data.districtId || undefined,
      }

      const url = supplier 
        ? `/api/suppliers/${supplier.id}`
        : '/api/suppliers'
      
      const method = supplier ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to save supplier')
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
          label="Supplier Name *"
          {...register('name')}
          error={errors.name?.message}
        />
        <Input
          label="Contact Person"
          {...register('contactPerson')}
          error={errors.contactPerson?.message}
        />
        <Input
          label="Email"
          type="email"
          {...register('email')}
          error={errors.email?.message}
        />
        <Input
          label="Phone *"
          {...register('phone')}
          error={errors.phone?.message}
        />
        <Input
          label="Address"
          {...register('address')}
          error={errors.address?.message}
        />
        <Input
          label="Tax ID"
          {...register('taxId')}
          error={errors.taxId?.message}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Country *
          </label>
          <select
            {...register('countryId')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">Select Country</option>
            {countries.map(country => (
              <option key={country.id} value={country.id}>{country.name}</option>
            ))}
          </select>
          {errors.countryId && (
            <p className="mt-1.5 text-sm text-red-600">{errors.countryId.message}</p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Region
          </label>
          <select
            {...register('regionId')}
            disabled={!selectedCountryId || loadingRegions}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-gray-100 text-gray-900"
          >
            <option value="">Select Region</option>
            {regions.map(region => (
              <option key={region.id} value={region.id}>{region.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            District
          </label>
          <select
            {...register('districtId')}
            disabled={!selectedRegionId || loadingDistricts}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-gray-100 text-gray-900"
          >
            <option value="">Select District</option>
            {districts.map(district => (
              <option key={district.id} value={district.id}>{district.name}</option>
            ))}
          </select>
        </div>
        <Input
          label="City"
          {...register('city')}
          error={errors.city?.message}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Payment Terms
          </label>
          <select
            {...register('paymentTerms')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="NET_15">Net 15</option>
            <option value="NET_30">Net 30</option>
            <option value="NET_60">Net 60</option>
            <option value="DUE_ON_RECEIPT">Due on Receipt</option>
          </select>
        </div>
        <Input
          label="Specialties (comma-separated)"
          placeholder="e.g., Antibiotics, Analgesics, Vaccines"
          {...register('specialties')}
          error={errors.specialties?.message}
          helperText="Separate multiple specialties with commas"
        />
        <Input
          label="Rating (1-5)"
          type="number"
          step="0.1"
          min="1"
          max="5"
          {...register('rating')}
          error={errors.rating?.message}
        />
        <Input
          label="Average Delivery Time (days)"
          type="number"
          {...register('deliveryTime')}
          error={errors.deliveryTime?.message}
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
          {supplier ? 'Update' : 'Create'} Supplier
        </Button>
      </div>
    </form>
  )
}

