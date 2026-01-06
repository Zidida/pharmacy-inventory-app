'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { UserRole } from '@prisma/client'

const userFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
  role: z.nativeEnum(UserRole),
  phone: z.string().optional(),
  licenseNumber: z.string().optional(),
  branchId: z.string().optional(),
  isActive: z.boolean().default(true),
})

type UserFormData = z.infer<typeof userFormSchema>

interface UserFormProps {
  user?: {
    id: string
    name: string
    email: string
    role: UserRole
    phone: string | null
    licenseNumber: string | null
    branchId: string | null
    isActive: boolean
  }
  branches: Array<{ id: string; name: string }>
  onSuccess: () => void
  onCancel: () => void
}

export function UserForm({ user, branches, onSuccess, onCancel }: UserFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: user ? {
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      phone: user.phone || '',
      licenseNumber: user.licenseNumber || '',
      branchId: user.branchId || '',
      isActive: user.isActive,
    } : {
      isActive: true,
      role: 'TECHNICIAN',
    },
  })

  const onSubmit = async (data: UserFormData) => {
    setIsSubmitting(true)
    setError('')

    try {
      const url = user ? `/api/users/${user.id}` : '/api/users'
      const method = user ? 'PUT' : 'POST'

      // Remove password if it's empty for updates
      const payload = { ...data }
      if (user && !payload.password) {
        delete payload.password
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to save user')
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
        label="Full Name *"
        {...register('name')}
        error={errors.name?.message}
      />

      <Input
        label="Email *"
        type="email"
        {...register('email')}
        error={errors.email?.message}
      />

      <Input
        label={user ? 'New Password (leave blank to keep current)' : 'Password *'}
        type="password"
        {...register('password')}
        error={errors.password?.message}
      />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Role *
        </label>
        <select
          {...register('role')}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
        >
          <option value="PHARMACIST">Pharmacist</option>
          <option value="TECHNICIAN">Technician</option>
          <option value="ADMIN">Admin</option>
          <option value="OWNER">Owner</option>
          <option value="INVENTORY_MANAGER">Inventory Manager</option>
        </select>
        {errors.role && (
          <p className="mt-1.5 text-sm text-red-600">{errors.role.message}</p>
        )}
      </div>

      <Input
        label="Phone"
        {...register('phone')}
        error={errors.phone?.message}
      />

      <Input
        label="License Number"
        {...register('licenseNumber')}
        error={errors.licenseNumber?.message}
      />

      {branches.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Branch
          </label>
          <select
            {...register('branchId')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
          >
            <option value="">No Branch</option>
            {branches.map(branch => (
              <option key={branch.id} value={branch.id}>{branch.name}</option>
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
          {user ? 'Update User' : 'Create User'}
        </Button>
      </div>
    </form>
  )
}

