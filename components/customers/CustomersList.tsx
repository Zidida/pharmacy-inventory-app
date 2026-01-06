'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { CustomerForm } from './CustomerForm'
import { Plus, Search, Edit, Trash2, Users, Calendar, Phone, Mail, AlertTriangle } from 'lucide-react'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { format } from 'date-fns'

interface Customer {
  id: string
  customerId: string
  name: string
  phone: string
  email: string | null
  address: string | null
  country: {
    id: string
    name: string
  } | null
  region: {
    id: string
    name: string
  } | null
  district: {
    id: string
    name: string
  } | null
  city: string | null
  dateOfBirth: Date | null
  gender: string | null
  bloodGroup: string | null
  allergies: string[]
  chronicConditions: string[]
  medicalNotes: string | null
  totalSpent: number
  lastVisit: Date | null
  _count: {
    sales: number
    prescriptions: number
  }
}

interface CustomersListProps {
  initialCustomers: Customer[]
  initialTotal: number
  initialPage: number
  initialLimit: number
  initialSearch: string
  countries: Array<{ id: string; name: string }>
  canManage: boolean
}

export default function CustomersList({
  initialCustomers,
  initialTotal,
  initialPage,
  initialLimit,
  initialSearch,
  countries,
  canManage
}: CustomersListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [search, setSearch] = useState(initialSearch)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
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
    if (!confirm('Are you sure you want to delete this customer? This action cannot be undone if they have sales or prescriptions.')) {
      return
    }

    setDeletingId(id)
    try {
      const response = await fetch(`/api/customers/${id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        router.refresh()
      } else {
        const data = await response.json()
        alert(data.error || 'Failed to delete customer')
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
          <h1 className="text-3xl font-bold text-gray-900">Customers/Patients</h1>
          <p className="text-gray-600 mt-1">
            Manage customer information and medical records
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditingCustomer(null)
              setShowAddModal(true)
            }}
            variant="primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Customer
          </Button>
        )}
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              placeholder="Search by name, customer ID, phone, or email..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Customers Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Customer Directory ({initialTotal} {initialTotal === 1 ? 'customer' : 'customers'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : initialCustomers.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No customers found</p>
              {canManage && (
                <Button
                  onClick={() => setShowAddModal(true)}
                  variant="primary"
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Customer
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Medical Info</TableHead>
                      <TableHead>Activity</TableHead>
                      <TableHead>Total Spent</TableHead>
                      {canManage && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {initialCustomers.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell>
                          <div className="font-mono text-sm font-medium text-gray-900">
                            {customer.customerId}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium text-gray-900">{customer.name}</div>
                            {customer.dateOfBirth && (
                              <div className="text-xs text-gray-500">
                                {format(customer.dateOfBirth, 'MMM dd, yyyy')}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm space-y-1">
                            <div className="flex items-center gap-2 text-gray-900">
                              <Phone className="w-3 h-3" />
                              {customer.phone}
                            </div>
                            {customer.email && (
                              <div className="flex items-center gap-2 text-gray-600">
                                <Mail className="w-3 h-3" />
                                {customer.email}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm space-y-1">
                            {customer.allergies.length > 0 && (
                              <div className="flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-amber-500" />
                                <span className="text-amber-600">
                                  {customer.allergies.length} {customer.allergies.length === 1 ? 'allergy' : 'allergies'}
                                </span>
                              </div>
                            )}
                            {customer.chronicConditions.length > 0 && (
                              <div className="text-gray-600">
                                {customer.chronicConditions.length} {customer.chronicConditions.length === 1 ? 'condition' : 'conditions'}
                              </div>
                            )}
                            {customer.bloodGroup && (
                              <div className="text-gray-600">Blood: {customer.bloodGroup}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            <div className="text-gray-900">
                              {customer._count.sales} {customer._count.sales === 1 ? 'sale' : 'sales'}
                            </div>
                            <div className="text-gray-600">
                              {customer._count.prescriptions} {customer._count.prescriptions === 1 ? 'prescription' : 'prescriptions'}
                            </div>
                            {customer.lastVisit && (
                              <div className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                                <Calendar className="w-3 h-3" />
                                Last: {format(customer.lastVisit, 'MMM dd, yyyy')}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-gray-900">
                            SLL {customer.totalSpent.toLocaleString()}
                          </div>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingCustomer(customer)
                                  setShowAddModal(true)
                                }}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(customer.id)}
                                disabled={deletingId === customer.id}
                              >
                                {deletingId === customer.id ? (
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
            setEditingCustomer(null)
          }}
          title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
          size="lg"
        >
          <CustomerForm
            customer={editingCustomer || undefined}
            countries={countries}
            onSuccess={() => {
              setShowAddModal(false)
              setEditingCustomer(null)
              router.refresh()
            }}
            onCancel={() => {
              setShowAddModal(false)
              setEditingCustomer(null)
            }}
          />
        </Modal>
      )}
    </div>
  )
}

