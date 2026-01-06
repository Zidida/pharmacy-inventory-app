'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'

const branchFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  address: z.string().min(1, 'Address is required'),
  city: z.string().min(1, 'City is required'),
  countryId: z.string().min(1, 'Country is required'),
  regionId: z.string().optional(),
  districtId: z.string().optional(),
  phone: z.string().min(1, 'Phone is required'),
  isActive: z.boolean().default(true),
})

type BranchFormData = z.infer<typeof branchFormSchema>

interface BranchFormProps {
  branch?: {
    id: string
    name: string
    address: string
    city: string
    countryId: string
    regionId: string | null
    districtId: string | null
    phone: string
    isActive: boolean
  }
  countries: Array<{
    id: string
    name: string
    regions: Array<{
      id: string
      name: string
      districts: Array<{ id: string; name: string }>
    }>
  }>
  onSuccess: () => void
  onCancel: () => void
}

export function BranchForm({ branch, countries, onSuccess, onCancel }: BranchFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [regions, setRegions] = useState<Array<{ id: string; name: string }>>([])
  const [districts, setDistricts] = useState<Array<{ id: string; name: string }>>([])

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    setValue,
  } = useForm<BranchFormData>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: branch ? {
      name: branch.name,
      address: branch.address,
      city: branch.city,
      countryId: branch.countryId,
      regionId: branch.regionId || '',
      districtId: branch.districtId || '',
      phone: branch.phone,
      isActive: branch.isActive,
    } : {
      isActive: true,
    },
  })

  const selectedCountryId = watch('countryId')
  const selectedRegionId = watch('regionId')

  useEffect(() => {
    if (selectedCountryId) {
      const country = countries.find(c => c.id === selectedCountryId)
      if (country) {
        setRegions(country.regions || [])
        
        if (branch?.countryId === selectedCountryId && branch?.regionId) {
          // Restore the region, districts will be loaded by the region useEffect
          setValue('regionId', branch.regionId)
        } else {
          setValue('regionId', '')
          setValue('districtId', '')
          setDistricts([])
        }
      }
    } else {
      setRegions([])
      setDistricts([])
      setValue('regionId', '')
      setValue('districtId', '')
    }
  }, [selectedCountryId, countries, branch, setValue])

  useEffect(() => {
    if (selectedRegionId && selectedCountryId) {
      const country = countries.find(c => c.id === selectedCountryId)
      if (country) {
        const region = country.regions?.find(r => r.id === selectedRegionId)
        if (region) {
          const regionDistricts = region.districts || []
          setDistricts(regionDistricts)
          
          // If editing and this is the original region, restore the district
          if (branch?.regionId === selectedRegionId && branch?.districtId) {
            // Only set if the district still exists in the list
            if (regionDistricts.some(d => d.id === branch.districtId)) {
              setValue('districtId', branch.districtId)
            } else {
              setValue('districtId', '')
            }
          } else {
            setValue('districtId', '')
          }
        } else {
          setDistricts([])
          setValue('districtId', '')
        }
      }
    } else {
      setDistricts([])
      if (!selectedRegionId) {
        setValue('districtId', '')
      }
    }
  }, [selectedRegionId, selectedCountryId, countries, branch, setValue])

  const onSubmit = async (data: BranchFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      const url = branch ? `/api/branches/${branch.id}` : '/api/branches'
      const method = branch ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to save branch')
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

      <Input
        label="Branch Name *"
        {...register('name')}
        error={errors.name?.message}
      />

      <Input
        label="Address *"
        {...register('address')}
        error={errors.address?.message}
      />

      <Input
        label="City *"
        {...register('city')}
        error={errors.city?.message}
      />

      <Input
        label="Phone *"
        {...register('phone')}
        error={errors.phone?.message}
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

      {regions.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Region
          </label>
          <select
            {...register('regionId')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">Select Region</option>
            {regions.map(region => (
              <option key={region.id} value={region.id}>{region.name}</option>
            ))}
          </select>
        </div>
      )}

      {districts.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            District
          </label>
          <select
            {...register('districtId')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">Select District</option>
            {districts.map(district => (
              <option key={district.id} value={district.id}>{district.name}</option>
            ))}
          </select>
        </div>
      )}

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          {...register('isActive')}
          className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
        />
        <span className="text-sm font-medium text-gray-700">Active</span>
      </label>

      <div className="flex justify-end gap-3 pt-4 border-t">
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
          {branch ? 'Update Branch' : 'Create Branch'}
        </Button>
      </div>
    </form>
  )
}

