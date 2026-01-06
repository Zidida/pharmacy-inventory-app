'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { ErrorMessage } from '@/components/shared/ErrorMessage'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRouter } from 'next/navigation'
import { Save, AlertCircle } from 'lucide-react'

const settingsFormSchema = z.object({
  lowStockThreshold: z.string().transform(val => {
    const num = parseInt(val)
    if (isNaN(num) || num <= 0) throw new Error('Must be a positive number')
    return num
  }),
  expiryAlertDays: z.string().transform(val => {
    const num = parseInt(val)
    if (isNaN(num) || num <= 0) throw new Error('Must be a positive number')
    return num
  }),
  enableSMSAlerts: z.boolean(),
  enableEmailAlerts: z.boolean(),
  autoReorderEnabled: z.boolean(),
  requirePrescription: z.boolean(),
  allowNegativeStock: z.boolean(),
  enableBarcodeScanning: z.boolean(),
  notifyOnLowStock: z.boolean(),
  notifyOnExpiry: z.boolean(),
  notifyOnStockout: z.boolean(),
})

type SettingsFormData = z.infer<typeof settingsFormSchema>

interface SettingsFormProps {
  initialSettings: {
    id: string
    lowStockThreshold: number
    expiryAlertDays: number
    enableSMSAlerts: boolean
    enableEmailAlerts: boolean
    autoReorderEnabled: boolean
    requirePrescription: boolean
    allowNegativeStock: boolean
    enableBarcodeScanning: boolean
    notifyOnLowStock: boolean
    notifyOnExpiry: boolean
    notifyOnStockout: boolean
  } | null
}

export default function SettingsForm({ initialSettings }: SettingsFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: initialSettings ? {
      lowStockThreshold: initialSettings.lowStockThreshold.toString(),
      expiryAlertDays: initialSettings.expiryAlertDays.toString(),
      enableSMSAlerts: initialSettings.enableSMSAlerts,
      enableEmailAlerts: initialSettings.enableEmailAlerts,
      autoReorderEnabled: initialSettings.autoReorderEnabled,
      requirePrescription: initialSettings.requirePrescription,
      allowNegativeStock: initialSettings.allowNegativeStock,
      enableBarcodeScanning: initialSettings.enableBarcodeScanning,
      notifyOnLowStock: initialSettings.notifyOnLowStock,
      notifyOnExpiry: initialSettings.notifyOnExpiry,
      notifyOnStockout: initialSettings.notifyOnStockout,
    } : {
      lowStockThreshold: '10',
      expiryAlertDays: '30',
      enableSMSAlerts: true,
      enableEmailAlerts: true,
      autoReorderEnabled: false,
      requirePrescription: true,
      allowNegativeStock: false,
      enableBarcodeScanning: true,
      notifyOnLowStock: true,
      notifyOnExpiry: true,
      notifyOnStockout: true,
    },
  })

  const onSubmit = async (data: SettingsFormData) => {
    setIsSubmitting(true)
    setError('')
    setSuccess(false)

    try {
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update settings')
      }

      setSuccess(true)
      router.refresh()
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && <ErrorMessage message={error} />}
      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-green-800">
          <AlertCircle className="w-5 h-5" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      {/* Alert Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Alert Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Low Stock Threshold"
            type="number"
            step="1"
            min="1"
            {...register('lowStockThreshold')}
            error={errors.lowStockThreshold?.message}
            helperText="Alert when stock falls below this number"
          />
          <Input
            label="Expiry Alert Days"
            type="number"
            step="1"
            min="1"
            {...register('expiryAlertDays')}
            error={errors.expiryAlertDays?.message}
            helperText="Alert when items expire within this many days"
          />
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('enableSMSAlerts')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Enable SMS Alerts</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('enableEmailAlerts')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Enable Email Alerts</span>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Business Rules */}
      <Card>
        <CardHeader>
          <CardTitle>Business Rules</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('requirePrescription')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Require Prescription for Prescription Medications</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('allowNegativeStock')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Allow Negative Stock</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('enableBarcodeScanning')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Enable Barcode Scanning</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('autoReorderEnabled')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Enable Automatic Reordering</span>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('notifyOnLowStock')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Notify on Low Stock</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('notifyOnExpiry')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Notify on Expiry</span>
            </label>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                {...register('notifyOnStockout')}
                className="w-4 h-4 text-teal-600 border-gray-300 rounded focus:ring-teal-500"
              />
              <span className="text-sm font-medium text-gray-700">Notify on Stockout</span>
            </label>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          isLoading={isSubmitting}
        >
          <Save className="w-4 h-4 mr-2" />
          Save Settings
        </Button>
      </div>
    </form>
  )
}

