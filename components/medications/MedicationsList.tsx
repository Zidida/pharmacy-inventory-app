'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MedicationForm } from './MedicationForm'
import { Plus, Search, Filter, Edit, Trash2, Eye, Package, AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

interface Medication {
  id: string
  name: string
  genericName: string | null
  brand: string | null
  sku: string
  barcode: string | null
  medicationType: string
  category: string
  form: string
  strength: string
  costPrice: number
  sellingPrice: number
  minStockLevel: number
  maxStockLevel: number
  reorderPoint: number
  status: string
  totalStock: number
  isLowStock: boolean
  supplier: {
    id: string
    name: string
  } | null
  _count: {
    batches: number
    sales: number
  }
}

interface MedicationsListProps {
  initialMedications: Medication[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialSearch: string
  initialCategory: string
  initialMedicationType: string
  initialStatus: string
  categories: string[]
  suppliers: Array<{ id: string; name: string }>
  canManage: boolean
}

export default function MedicationsList({
  initialMedications,
  initialTotal,
  initialPage,
  initialLimit,
  initialSearch,
  initialCategory,
  initialMedicationType,
  initialStatus,
  categories,
  suppliers,
  canManage
}: MedicationsListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [search, setSearch] = useState(initialSearch)
  const [category, setCategory] = useState(initialCategory)
  const [medicationType, setMedicationType] = useState(initialMedicationType)
  const [status, setStatus] = useState(initialStatus)
  const [showFilters, setShowFilters] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingMedication, setEditingMedication] = useState<Medication | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const totalPages = Math.ceil(initialTotal / initialLimit)

  const handleSearch = (value: string) => {
    setSearch(value)
    updateFilters({ search: value, page: '1' })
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

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this medication?')) {
      return
    }

    setDeletingId(id)
    try {
      const response = await fetch(`/api/medications/${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        router.refresh()
      } else {
        const data = await response.json()
        alert(data.error || 'Failed to delete medication')
      }
    } catch (error) {
      alert('An error occurred while deleting')
    } finally {
      setDeletingId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      IN_STOCK: 'bg-green-100 text-green-800',
      LOW_STOCK: 'bg-amber-100 text-amber-800',
      OUT_OF_STOCK: 'bg-red-100 text-red-800',
      DISCONTINUED: 'bg-gray-100 text-gray-800',
      QUARANTINED: 'bg-purple-100 text-purple-800'
    }
    return variants[status] || 'bg-gray-100 text-gray-800'
  }

  const getMedicationTypeBadge = (type: string) => {
    const variants: Record<string, string> = {
      PRESCRIPTION: 'bg-blue-100 text-blue-800',
      OVER_THE_COUNTER: 'bg-teal-100 text-teal-800',
      CONTROLLED_SUBSTANCE: 'bg-red-100 text-red-800',
      MEDICAL_SUPPLY: 'bg-gray-100 text-gray-800',
      VACCINE: 'bg-green-100 text-green-800',
      DIAGNOSTIC: 'bg-purple-100 text-purple-800'
    }
    return variants[type] || 'bg-gray-100 text-gray-800'
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Medications</h1>
          <p className="text-gray-600 mt-1">
            Manage your medication catalog
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingMedication(null)
              setShowAddModal(true)
            }}
            variant="primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Medication
          </Button>
        )}
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  placeholder="Search by name, SKU, or barcode..."
                  value={search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </Button>
          </div>

          {showFilters && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value)
                    updateFilters({ category: e.target.value, page: '1' })
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                >
                  <option value="">All Categories</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Medication Type
                </label>
                <select
                  value={medicationType}
                  onChange={(e) => {
                    setMedicationType(e.target.value)
                    updateFilters({ medicationType: e.target.value, page: '1' })
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                >
                  <option value="">All Types</option>
                  <option value="PRESCRIPTION">Prescription</option>
                  <option value="OVER_THE_COUNTER">Over the Counter</option>
                  <option value="CONTROLLED_SUBSTANCE">Controlled Substance</option>
                  <option value="MEDICAL_SUPPLY">Medical Supply</option>
                  <option value="VACCINE">Vaccine</option>
                  <option value="DIAGNOSTIC">Diagnostic</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value)
                    updateFilters({ status: e.target.value, page: '1' })
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900"
                >
                  <option value="">All Status</option>
                  <option value="IN_STOCK">In Stock</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                  <option value="DISCONTINUED">Discontinued</option>
                  <option value="QUARANTINED">Quarantined</option>
                </select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Medications Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>
              Medication Catalog ({initialTotal} {initialTotal === 1 ? 'item' : 'items'})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : initialMedications.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No medications found</p>
              {canManage && (
                <Button
                  onClick={() => setShowAddModal(true)}
                  variant="primary"
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Medication
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Price</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialMedications.map((medication) => (
                      <TableRow key={medication.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium text-gray-900">{medication.name}</div>
                            {medication.genericName && (
                              <div className="text-sm text-gray-500">{medication.genericName}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-sm">{medication.sku}</span>
                        </TableCell>
                        <TableCell>{medication.category}</TableCell>
                        <TableCell>
                          <span className={`inline-block px-2 py-1 text-xs font-semibold rounded ${getMedicationTypeBadge(medication.medicationType)}`}>
                            {medication.medicationType.replace('_', ' ')}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className={medication.isLowStock ? 'text-amber-600 font-semibold' : 'text-gray-900'}>
                              {medication.totalStock}
                            </span>
                            {medication.isLowStock && (
                              <AlertTriangle className="w-4 h-4 text-amber-600" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className={`inline-block px-2 py-1 text-xs font-semibold rounded ${getStatusBadge(medication.status)}`}>
                            {medication.status.replace('_', ' ')}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div className="font-medium text-gray-900">
                              SLL {medication.sellingPrice.toLocaleString()}
                            </div>
                            <div className="text-gray-500">
                              Cost: SLL {medication.costPrice.toLocaleString()}
                            </div>
                          </div>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingMedication(medication)
                                  setShowAddModal(true)
                                }}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(medication.id)}
                                disabled={deletingId === medication.id}
                              >
                                {deletingId === medication.id ? (
                                  <LoadingSpinner size="sm" />
                                ) : (
                                  <Trash2 className="w-4 h-4 text-red-600" />
                                )}
                              </Button>
                            </div>
                          </TableCell>
                        )}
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
                      onClick={() => updateFilters({ page: String(initialPage - 1) })}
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
                      onClick={() => updateFilters({ page: String(initialPage + 1) })}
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

      {/* Add/Edit Modal */}
      {canManage && (
        <Modal
          isOpen={showAddModal}
          onClose={() => {
            setShowAddModal(false)
            setEditingMedication(null)
          }}
          title={editingMedication ? 'Edit Medication' : 'Add New Medication'}
          size="lg"
        >
          <MedicationForm
            medication={editingMedication || undefined}
            suppliers={suppliers}
            onSuccess={() => {
              setShowAddModal(false)
              setEditingMedication(null)
              router.refresh()
            }}
            onCancel={() => {
              setShowAddModal(false)
              setEditingMedication(null)
            }}
          />
        </Modal>
      )}
    </div>
  )
}

