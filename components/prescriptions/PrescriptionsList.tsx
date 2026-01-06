'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { PrescriptionForm } from './PrescriptionForm'
import { Plus, Search, FileText, Calendar, User, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { format, isPast, isBefore } from 'date-fns'

interface PrescriptionItem {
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
  isDispensed: boolean
}

interface Prescription {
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
  isDispensed: boolean
  dispensedAt: Date | null
  items: PrescriptionItem[]
  dispensedBy: {
    id: string
    name: string
  } | null
}

interface PrescriptionsListProps {
  initialPrescriptions: Prescription[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialSearch: string
  initialStatus: string
  customers: Array<{ id: string; name: string; phone: string; customerId: string }>
  medications: Array<{ id: string; name: string; strength: string; form: string; requiresPrescription: boolean }>
  canManage: boolean
}

export default function PrescriptionsList({
  initialPrescriptions,
  initialTotal,
  initialPage,
  initialLimit,
  initialSearch,
  initialStatus,
  customers,
  medications,
  canManage
}: PrescriptionsListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [search, setSearch] = useState(initialSearch)
  const [status, setStatus] = useState(initialStatus)
  const [showAddModal, setShowAddModal] = useState(false)
  const [viewingPrescription, setViewingPrescription] = useState<Prescription | null>(null)
  const [dispensingId, setDispensingId] = useState<string | null>(null)

  const totalPages = Math.ceil(initialTotal / initialLimit)

  const handleSearch = (value: string) => {
    setSearch(value)
    updateFilters({ search: value, page: '1' })
  }

  const handleStatusChange = (value: string) => {
    setStatus(value)
    updateFilters({ status: value, page: '1' })
  }

  const updateFilters = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString())
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    })

    startTransition(() => {
      router.push(`?${params.toString()}`)
    })
  }

  const handleDispense = async (id: string) => {
    if (!window.confirm('Mark this prescription as dispensed? This action cannot be undone.')) {
      return
    }
    setDispensingId(id)
    try {
      const response = await fetch(`/api/prescriptions/${id}/dispense`, {
        method: 'PUT',
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to dispense prescription')
      }
      router.refresh()
    } catch (error: any) {
      console.error('Dispense error:', error)
      alert(error.message || 'Failed to dispense prescription.')
    } finally {
      setDispensingId(null)
    }
  }

  const getStatusBadge = (prescription: Prescription) => {
    if (prescription.isDispensed) {
      return <Badge variant="success">Dispensed</Badge>
    }
    if (isPast(prescription.expiryDate)) {
      return <Badge variant="destructive">Expired</Badge>
    }
    const daysUntilExpiry = Math.floor((prescription.expiryDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    if (daysUntilExpiry <= 7) {
      return <Badge variant="warning">Expiring Soon</Badge>
    }
    return <Badge variant="primary">Active</Badge>
  }

  return (
    <div className="space-y-6">
      {/* Header and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex-1 w-full md:w-auto">
              <Input
                type="text"
                placeholder="Search prescriptions by number, prescriber, or customer..."
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                icon={<Search className="w-4 h-4 text-gray-500" />}
              />
            </div>
            <div className="flex items-center gap-4 w-full md:w-auto">
              <select
                value={status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="w-full md:w-40 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
              >
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="dispensed">Dispensed</option>
                <option value="expired">Expired</option>
              </select>
              {canManage && (
                <Button onClick={() => setShowAddModal(true)} variant="primary" className="w-full md:w-auto">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Prescription
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Prescriptions Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Prescriptions ({initialTotal} {initialTotal === 1 ? 'prescription' : 'prescriptions'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : initialPrescriptions.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No prescriptions found</p>
              {canManage && (
                <Button
                  onClick={() => setShowAddModal(true)}
                  variant="primary"
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Prescription
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Prescription #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Prescriber</TableHead>
                      <TableHead>Issue Date</TableHead>
                      <TableHead>Expiry Date</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialPrescriptions.map((prescription) => (
                      <TableRow key={prescription.id}>
                        <TableCell>
                          <div className="font-medium text-gray-900">{prescription.prescriptionNumber}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{prescription.customer.name}</div>
                          <div className="text-xs text-gray-500">{prescription.customer.customerId}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{prescription.prescriberName}</div>
                          {prescription.prescriberLicense && (
                            <div className="text-xs text-gray-500">License: {prescription.prescriberLicense}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <Calendar className="w-3 h-3" />
                            {format(prescription.issueDate, 'MMM dd, yyyy')}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <Calendar className="w-3 h-3" />
                            {format(prescription.expiryDate, 'MMM dd, yyyy')}
                          </div>
                          {isPast(prescription.expiryDate) && !prescription.isDispensed && (
                            <div className="text-xs text-red-600 mt-1 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Expired
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {prescription.items.length} {prescription.items.length === 1 ? 'item' : 'items'}
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(prescription)}
                          {prescription.isDispensed && prescription.dispensedBy && (
                            <div className="text-xs text-gray-500 mt-1">
                              By: {prescription.dispensedBy.name}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setViewingPrescription(prescription)}
                            >
                              View
                            </Button>
                            {canManage && !prescription.isDispensed && !isPast(prescription.expiryDate) && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleDispense(prescription.id)}
                                disabled={dispensingId === prescription.id}
                              >
                                {dispensingId === prescription.id ? (
                                  <LoadingSpinner size="sm" />
                                ) : (
                                  <>
                                    <CheckCircle className="w-4 h-4 mr-1" />
                                    Dispense
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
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

      {/* Add/View Modal - Always render when canManage is true for smooth transitions */}
      {canManage ? (
        <Modal
          isOpen={showAddModal || !!viewingPrescription}
          onClose={() => {
            setShowAddModal(false)
            setViewingPrescription(null)
          }}
          title={viewingPrescription ? 'View Prescription' : 'Add New Prescription'}
          size="lg"
        >
          <PrescriptionForm
            prescription={viewingPrescription}
            customers={customers}
            medications={medications}
            onSuccess={() => {
              setShowAddModal(false)
              setViewingPrescription(null)
              router.refresh()
            }}
            onCancel={() => {
              setShowAddModal(false)
              setViewingPrescription(null)
            }}
            readOnly={!!viewingPrescription}
          />
        </Modal>
      ) : null}
    </div>
  )
}

