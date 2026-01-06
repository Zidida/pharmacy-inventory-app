'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { SupplierForm } from './SupplierForm'
import { Plus, Search, Edit, Trash2, Building2, Star, Package } from 'lucide-react'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

interface Supplier {
  id: string
  name: string
  contactPerson: string | null
  email: string | null
  phone: string
  address: string | null
  country: {
    id: string
    name: string
  }
  region: {
    id: string
    name: string
  } | null
  district: {
    id: string
    name: string
  } | null
  city: string | null
  taxId: string | null
  paymentTerms: string
  specialties: string[]
  rating: number | null
  deliveryTime: number | null
  isActive: boolean
  _count: {
    medications: number
    purchaseOrders: number
  }
}

interface SuppliersListProps {
  initialSuppliers: Supplier[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialSearch: string
  initialIsActive: string
  countries: Array<{ id: string; name: string }>
  canManage: boolean
}

export default function SuppliersList({
  initialSuppliers,
  initialTotal,
  initialPage,
  initialLimit,
  initialSearch,
  initialIsActive,
  countries,
  canManage
}: SuppliersListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [search, setSearch] = useState(initialSearch)
  const [isActive, setIsActive] = useState(initialIsActive)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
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
    if (!confirm('Are you sure you want to delete this supplier? This will mark them as inactive.')) {
      return
    }

    setDeletingId(id)
    try {
      const response = await fetch(`/api/suppliers/${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        router.refresh()
      } else {
        const data = await response.json()
        alert(data.error || 'Failed to delete supplier')
      }
    } catch (error) {
      alert('An error occurred while deleting')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Suppliers</h1>
          <p className="text-gray-600 mt-1">
            Manage your supplier network
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingSupplier(null)
              setShowAddModal(true)
            }}
            variant="primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Supplier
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
                  placeholder="Search by name, email, phone, or contact person..."
                  value={search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive === 'true'}
                  onChange={(e) => {
                    const value = e.target.checked ? 'true' : ''
                    setIsActive(value)
                    updateFilters({ isActive: value, page: '1' })
                  }}
                  className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-sm font-medium text-gray-700">Active Only</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Suppliers Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Supplier Directory ({initialTotal} {initialTotal === 1 ? 'supplier' : 'suppliers'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : initialSuppliers.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No suppliers found</p>
              {canManage && (
                <Button
                  onClick={() => setShowAddModal(true)}
                  variant="primary"
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Supplier
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Specialties</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Performance</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialSuppliers.map((supplier) => (
                      <TableRow key={supplier.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium text-gray-900">{supplier.name}</div>
                            {supplier.contactPerson && (
                              <div className="text-sm text-gray-500">{supplier.contactPerson}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {supplier.email && (
                              <div className="text-gray-900">{supplier.email}</div>
                            )}
                            <div className="text-gray-600">{supplier.phone}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-gray-600">
                            {supplier.district?.name || supplier.region?.name || supplier.country.name}
                            {supplier.city && `, ${supplier.city}`}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {supplier.specialties.slice(0, 2).map((specialty, idx) => (
                              <Badge key={idx} variant="info" className="text-xs">
                                {specialty}
                              </Badge>
                            ))}
                            {supplier.specialties.length > 2 && (
                              <span className="text-xs text-gray-500">
                                +{supplier.specialties.length - 2}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {supplier.rating ? (
                            <div className="flex items-center gap-1">
                              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                              <span className="text-sm font-medium">{supplier.rating.toFixed(1)}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">No rating</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div className="text-gray-900">
                              <Package className="w-4 h-4 inline mr-1" />
                              {supplier._count.medications} meds
                            </div>
                            <div className="text-gray-600">
                              {supplier._count.purchaseOrders} orders
                            </div>
                            {supplier.deliveryTime && (
                              <div className="text-gray-500 text-xs">
                                ~{supplier.deliveryTime}d delivery
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {supplier.isActive ? (
                            <Badge variant="success">Active</Badge>
                          ) : (
                            <Badge variant="default">Inactive</Badge>
                          )}
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingSupplier(supplier)
                                  setShowAddModal(true)
                                }}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(supplier.id)}
                                disabled={deletingId === supplier.id}
                              >
                                {deletingId === supplier.id ? (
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
            setEditingSupplier(null)
          }}
          title={editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
          size="lg"
        >
          <SupplierForm
            supplier={editingSupplier || undefined}
            countries={countries}
            onSuccess={() => {
              setShowAddModal(false)
              setEditingSupplier(null)
              router.refresh()
            }}
            onCancel={() => {
              setShowAddModal(false)
              setEditingSupplier(null)
            }}
          />
        </Modal>
      )}
    </div>
  )
}

