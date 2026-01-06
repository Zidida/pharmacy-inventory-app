'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'

const customerFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  address: z.string().optional(),
  countryId: z.string().optional(),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  city: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  bloodGroup: z.string().optional(),
  allergies: z.string().optional(), // Comma-separated string
  chronicConditions: z.string().optional(), // Comma-separated string
  medicalNotes: z.string().optional(),
})

type CustomerFormData = z.infer<typeof customerFormSchema>

interface CustomerFormProps {
  customer?: {
    id: string
    customerId: string
    name: string
    phone: string
    email: string | null
    address: string | null
    countryId: string | null
    regionId: string | null
    districtId: string | null
    city: string | null
    dateOfBirth: Date | null
    gender: string | null
    bloodGroup: string | null
    allergies: string[]
    chronicConditions: string[]
    medicalNotes: string | null
  }
  countries: Array<{ id: string; name: string }>
  onSuccess: () => void
  onCancel: () => void
}

export function CustomerForm({ customer, countries, onSuccess, onCancel }: CustomerFormProps) {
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
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: customer ? {
      name: customer.name,
      phone: customer.phone,
      email: customer.email || '',
      address: customer.address || '',
      countryId: customer.countryId || '',
      regionId: customer.regionId || '',
      districtId: customer.districtId || '',
      city: customer.city || '',
      dateOfBirth: customer.dateOfBirth ? customer.dateOfBirth.toISOString().split('T')[0] : '',
      gender: (customer.gender as 'MALE' | 'FEMALE' | 'OTHER') || undefined,
      bloodGroup: customer.bloodGroup || '',
      allergies: customer.allergies.join(', '),
      chronicConditions: customer.chronicConditions.join(', '),
      medicalNotes: customer.medicalNotes || '',
    } : {}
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

  const onSubmit = async (data: CustomerFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      // Parse allergies and conditions from comma-separated strings
      const allergies = data.allergies
        ? data.allergies.split(',').map(s => s.trim()).filter(s => s.length > 0)
        : []

      const chronicConditions = data.chronicConditions
        ? data.chronicConditions.split(',').map(s => s.trim()).filter(s => s.length > 0)
        : []

      const payload = {
        ...data,
        allergies,
        chronicConditions,
        email: data.email === '' ? undefined : data.email,
        regionId: data.regionId || undefined,
        districtId: data.districtId || undefined,
        countryId: data.countryId || undefined,
      }

      const url = customer 
        ? `/api/customers/${customer.id}`
        : '/api/customers'
      
      const method = customer ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to save customer')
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
          label="Full Name *"
          {...register('name')}
          error={errors.name?.message}
        />
        <Input
          label="Phone Number *"
          {...register('phone')}
          error={errors.phone?.message}
        />
        <Input
          label="Email"
          type="email"
          {...register('email')}
          error={errors.email?.message}
        />
        <Input
          label="Date of Birth"
          type="date"
          {...register('dateOfBirth')}
          error={errors.dateOfBirth?.message}
        />
        <Input
          label="Address"
          {...register('address')}
          error={errors.address?.message}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Gender
          </label>
          <select
            {...register('gender')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">Select Gender</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Country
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
        <Input
          label="Blood Group"
          placeholder="e.g., A+, O-, B+"
          {...register('bloodGroup')}
          error={errors.bloodGroup?.message}
        />
        <Input
          label="Allergies (comma-separated)"
          placeholder="e.g., Penicillin, Aspirin, Latex"
          {...register('allergies')}
          error={errors.allergies?.message}
          helperText="Separate multiple allergies with commas"
        />
        <Input
          label="Chronic Conditions (comma-separated)"
          placeholder="e.g., Hypertension, Diabetes, Asthma"
          {...register('chronicConditions')}
          error={errors.chronicConditions?.message}
          helperText="Separate multiple conditions with commas"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Medical Notes
        </label>
        <textarea
          {...register('medicalNotes')}
          rows={3}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          placeholder="Additional medical information or notes..."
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
          {customer ? 'Update' : 'Create'} Customer
        </Button>
      </div>
    </form>
  )
}

