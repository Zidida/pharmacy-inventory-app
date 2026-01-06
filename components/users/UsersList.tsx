'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { UserForm } from './UserForm'
import { Plus, Edit, Trash2, User as UserIcon } from 'lucide-react'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { UserRole } from '@prisma/client'

interface User {
  id: string
  name: string
  email: string
  role: UserRole
  phone: string | null
  licenseNumber: string | null
  isActive: boolean
  lastLogin: Date | null
  createdAt: Date
  branch: {
    id: string
    name: string
  } | null
}

interface UsersListProps {
  initialUsers: User[]
  branches: Array<{ id: string; name: string }>
}

export default function UsersList({ initialUsers, branches }: UsersListProps) {
  const router = useRouter()
  const [users, setUsers] = useState(initialUsers)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this user?')) {
      return
    }

    setDeletingId(id)
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete user')
      }

      setUsers(users.filter(u => u.id !== id))
      router.refresh()
    } catch (error: any) {
      console.error('Delete error:', error)
      alert(error.message || 'Failed to delete user.')
    } finally {
      setDeletingId(null)
    }
  }

  const getRoleBadge = (role: UserRole) => {
    const colors: Record<UserRole, 'primary' | 'secondary' | 'success' | 'warning'> = {
      OWNER: 'primary',
      ADMIN: 'secondary',
      PHARMACIST: 'success',
      TECHNICIAN: 'warning',
      INVENTORY_MANAGER: 'secondary',
    }
    return <Badge variant={colors[role]}>{role.replace('_', ' ')}</Badge>
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900">
                Users ({users.length})
              </h2>
            </div>
            <Button onClick={() => setShowAddModal(true)} variant="primary">
              <Plus className="w-4 h-4 mr-2" />
              Add User
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
        </CardHeader>
        <CardContent>
          {users.length === 0 ? (
            <div className="text-center py-12">
              <UserIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No users found</p>
              <Button
                onClick={() => setShowAddModal(true)}
                variant="primary"
                className="mt-4"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add First User
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>License</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="font-medium text-gray-900">{user.name}</div>
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{getRoleBadge(user.role)}</TableCell>
                      <TableCell>{user.phone || '-'}</TableCell>
                      <TableCell>{user.branch?.name || '-'}</TableCell>
                      <TableCell>{user.licenseNumber || '-'}</TableCell>
                      <TableCell>
                        {user.isActive ? (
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
                              setEditingUser(user)
                              setShowAddModal(true)
                            }}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(user.id)}
                            disabled={deletingId === user.id}
                          >
                            {deletingId === user.id ? (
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
          setEditingUser(null)
        }}
        title={editingUser ? 'Edit User' : 'Add New User'}
        size="lg"
      >
        <UserForm
          user={editingUser || undefined}
          branches={branches}
          onSuccess={() => {
            setShowAddModal(false)
            setEditingUser(null)
            router.refresh()
          }}
          onCancel={() => {
            setShowAddModal(false)
            setEditingUser(null)
          }}
        />
      </Modal>
    </div>
  )
}

