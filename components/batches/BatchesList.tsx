'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Filter, Plus, AlertTriangle, Package } from 'lucide-react'
import { format } from 'date-fns'
import { differenceInDays } from 'date-fns'

interface Batch {
  id: string
  batchNumber: string
  medicationId: string
  expiryDate: Date
  manufactureDate: Date | null
  quantity: number
  currentStock: number
  costPrice: number
  sellingPrice: number
  expiryAlert: string | null
  isQuarantined: boolean
  quarantineReason: string | null
  medication: {
    id: string
    name: string
    sku: string
    form: string
    strength: string
  }
  expiryAlerts: Array<{ id: string }>
}

interface BatchesListProps {
  initialBatches: Batch[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialMedicationId: string
  initialExpiryAlert: string
  medications: Array<{ id: string; name: string; sku: string }>
  canManage: boolean
}

export default function BatchesList({
  initialBatches,
  initialTotal,
  initialPage,
  initialLimit,
  initialMedicationId,
  initialExpiryAlert,
  medications,
  canManage
}: BatchesListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [showFilters, setShowFilters] = useState(false)
  const [medicationId, setMedicationId] = useState(initialMedicationId)
  const [expiryAlert, setExpiryAlert] = useState(initialExpiryAlert)

  const totalPages = Math.ceil(initialTotal / initialLimit)

  const updateFilters = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString())
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    })
    params.set('page', '1') // Reset to page 1 on filter change

    startTransition(() => {
      router.push(`?${params.toString()}`)
    })
  }

  const getExpiryBadge = (batch: Batch) => {
    const daysUntilExpiry = differenceInDays(batch.expiryDate, new Date())
    const alertLevel = batch.expiryAlert || 'NORMAL'

    if (daysUntilExpiry < 0) {
      return <Badge variant="danger">EXPIRED</Badge>
    }
    if (alertLevel === 'CRITICAL') {
      return <Badge variant="danger">CRITICAL ({daysUntilExpiry}d)</Badge>
    }
    if (alertLevel === 'WARNING') {
      return <Badge variant="warning">WARNING ({daysUntilExpiry}d)</Badge>
    }
    return <Badge variant="success">NORMAL ({daysUntilExpiry}d)</Badge>
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Batch Management</h1>
          <p className="text-gray-600 mt-1">
            Track medication batches and expiry dates
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="w-4 h-4 mr-2" />
          Filters
        </Button>
      </div>

      {/* Filters */}
      {showFilters && (
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Medication
                </label>
                <select
                  value={medicationId}
                  onChange={(e) => {
                    setMedicationId(e.target.value)
                    updateFilters({ medicationId: e.target.value })
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                >
                  <option value="">All Medications</option>
                  {medications.map(med => (
                    <option key={med.id} value={med.id}>
                      {med.name} ({med.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Expiry Alert Level
                </label>
                <select
                  value={expiryAlert}
                  onChange={(e) => {
                    setExpiryAlert(e.target.value)
                    updateFilters({ expiryAlert: e.target.value })
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                >
                  <option value="">All Levels</option>
                  <option value="CRITICAL">Critical (&lt; 30 days)</option>
                  <option value="WARNING">Warning (30-90 days)</option>
                  <option value="NORMAL">Normal (&gt; 90 days)</option>
                  <option value="EXPIRED">Expired</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batches Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Medication Batches ({initialTotal} {initialTotal === 1 ? 'batch' : 'batches'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
            </div>
          ) : initialBatches.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No batches found</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Batch Number</TableHead>
                      <TableHead>Medication</TableHead>
                      <TableHead>Expiry Date</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead>Expiry Alert</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialBatches.map((batch) => {
                      const daysUntilExpiry = differenceInDays(batch.expiryDate, new Date())
                      return (
                        <TableRow key={batch.id}>
                          <TableCell>
                            <span className="font-mono font-medium">{batch.batchNumber}</span>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">{batch.medication.name}</div>
                              <div className="text-sm text-gray-500">
                                {batch.medication.form} {batch.medication.strength}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {format(batch.expiryDate, 'MMM dd, yyyy')}
                              </div>
                              <div className="text-xs text-gray-500">
                                {daysUntilExpiry >= 0 
                                  ? `${daysUntilExpiry} days remaining`
                                  : `${Math.abs(daysUntilExpiry)} days expired`
                                }
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {batch.currentStock} / {batch.quantity}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getExpiryBadge(batch)}
                          </TableCell>
                          <TableCell>
                            {batch.isQuarantined ? (
                              <Badge variant="danger">Quarantined</Badge>
                            ) : (
                              <Badge variant="success">Active</Badge>
                            )}
                          </TableCell>
                          {canManage && (
                            <TableCell>
                              <Button variant="ghost" size="sm">
                                View
                              </Button>
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-between">
                  <div className="text-sm text-gray-500">
                    Showing {((initialPage - 1) * initialLimit) + 1} to {Math.min(initialPage * initialLimit, initialTotal)} of {initialTotal} results
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const params = new URLSearchParams(searchParams.toString())
                        params.set('page', String(initialPage - 1))
                        router.push(`?${params.toString()}`)
                      }}
                      disabled={initialPage === 1 || isPending}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-gray-500">
                      Page {initialPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const params = new URLSearchParams(searchParams.toString())
                        params.set('page', String(initialPage + 1))
                        router.push(`?${params.toString()}`)
                      }}
                      disabled={initialPage === totalPages || isPending}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

