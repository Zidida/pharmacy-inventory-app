'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { BranchForm } from './BranchForm'
import { Plus, Edit, Trash2, Building2 } from 'lucide-react'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

interface Branch {
  id: string
  name: string
  address: string
  city: string
  phone: string
  isActive: boolean
  country: { id: string; name: string }
  region: { id: string; name: string } | null
  district: { id: string; name: string } | null
  _count: {
    users: number
    stockLevels: number
    sales: number
  }
}

interface BranchesListProps {
  initialBranches: Branch[]
  countries: Array<{
    id: string
    name: string
    regions: Array<{
      id: string
      name: string
      districts: Array<{ id: string; name: string }>
    }>
  }>
}

export default function BranchesList({ initialBranches, countries }: BranchesListProps) {
  const router = useRouter()
  const [branches, setBranches] = useState(initialBranches)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this branch?')) {
      return
    }

    setDeletingId(id)
    try {
      const response = await fetch(`/api/branches/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete branch')
      }

      setBranches(branches.filter(b => b.id !== id))
      router.refresh()
    } catch (error: any) {
      console.error('Delete error:', error)
      alert(error.message || 'Failed to delete branch.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900">
                Branches ({branches.length})
              </h2>
            </div>
            <Button onClick={() => setShowAddModal(true)} variant="primary">
              <Plus className="w-4 h-4 mr-2" />
              Add Branch
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Branches</CardTitle>
        </CardHeader>
        <CardContent>
          {branches.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No branches found</p>
              <Button
                onClick={() => setShowAddModal(true)}
                variant="primary"
                className="mt-4"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add First Branch
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Users</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {branches.map((branch) => (
                    <TableRow key={branch.id}>
                      <TableCell>
                        <div className="font-medium text-gray-900">{branch.name}</div>
                      </TableCell>
                      <TableCell>{branch.address}</TableCell>
                      <TableCell>{branch.city}</TableCell>
                      <TableCell>{branch.phone}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {branch.district?.name || branch.region?.name || branch.country.name}
                        </div>
                      </TableCell>
                      <TableCell>{branch._count.users}</TableCell>
                      <TableCell>
                        {branch.isActive ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="destructive">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingBranch(branch)
                              setShowAddModal(true)
                            }}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(branch.id)}
                            disabled={deletingId === branch.id}
                          >
                            {deletingId === branch.id ? (
                              <LoadingSpinner size="sm" />
                            ) : (
                              <Trash2 className="w-4 h-4 text-red-600" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false)
          setEditingBranch(null)
        }}
        title={editingBranch ? 'Edit Branch' : 'Add New Branch'}
        size="lg"
      >
        <BranchForm
          branch={editingBranch || undefined}
          countries={countries}
          onSuccess={() => {
            setShowAddModal(false)
            setEditingBranch(null)
            router.refresh()
          }}
          onCancel={() => {
            setShowAddModal(false)
            setEditingBranch(null)
          }}
        />
      </Modal>
    </div>
  )
}

