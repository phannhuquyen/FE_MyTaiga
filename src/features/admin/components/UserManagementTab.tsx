import { DropdownSelect } from '@/components/ui'
import { useState, useMemo } from 'react'
import { Icon } from '@/components/ui'
import { adminService } from '../services/adminService'
import type { AdminUser } from '../types'
import { CreateUserModal } from './CreateUserModal'
import { LockUserModal } from './LockUserModal'
import { UnlockUserModal } from './UnlockUserModal'
import { SelfLockErrorModal } from './SelfLockErrorModal'
import { cn } from '@/lib/utils'

interface UserManagementTabProps {
  onNavigateToPermissions?: () => void
}

export function UserManagementTab({ onNavigateToPermissions }: UserManagementTabProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 5

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [targetLockUser, setTargetLockUser] = useState<AdminUser | null>(null)
  const [targetUnlockUser, setTargetUnlockUser] = useState<AdminUser | null>(null)
  const [isSelfLockErrorOpen, setIsSelfLockErrorOpen] = useState(false)
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [isBulkLockOpen, setIsBulkLockOpen] = useState(false)
  const [isBulkLocking, setIsBulkLocking] = useState(false)
  const [bulkLockError, setBulkLockError] = useState<string | null>(null)

  // Load live data from service
  const users = adminService.getUsers()

  const activeCount = useMemo(() => users.filter((u) => u.status === 'active').length, [users])
  const lockedCount = useMemo(() => users.filter((u) => u.status === 'locked').length, [users])
  const adminCount = useMemo(() => users.filter((u) => u.role === 'admin').length, [users])

  // Filtered list
  const filteredUsers = useMemo(() => {
    return adminService.getUsers({
      search: searchTerm,
      role: roleFilter,
      status: statusFilter,
    })
  }, [searchTerm, roleFilter, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize))
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredUsers.slice(start, start + pageSize)
  }, [filteredUsers, currentPage, pageSize])
  const selectedUsers = users.filter((user) => selectedUserIds.includes(user.id))
  const eligibleBulkUsers = selectedUsers.filter(
    (user) => user.role !== 'admin' && !user.isSelf && user.status === 'active',
  )

  const handleResetFilters = () => {
    setSearchTerm('')
    setRoleFilter('all')
    setStatusFilter('all')
    setCurrentPage(1)
  }

  const handleLockClick = (user: AdminUser) => {
    if (user.isSelf || user.email === 'quocbao.admin@scrumban.io') {
      setIsSelfLockErrorOpen(true)
      return
    }
    setTargetLockUser(user)
  }

  const handleToggleSelectAll = () => {
    const selectableIds = paginatedUsers.filter((user) => user.role !== 'admin').map((user) => user.id)
    if (selectableIds.every((id) => selectedUserIds.includes(id))) {
      setSelectedUserIds((selected) => selected.filter((id) => !selectableIds.includes(id)))
    } else {
      setSelectedUserIds((selected) => [...new Set([...selected, ...selectableIds])])
    }
  }

  const handleBulkLock = async () => {
    if (!eligibleBulkUsers.length || isBulkLocking) return
    setIsBulkLocking(true)
    setBulkLockError(null)
    const results = await Promise.all(
      eligibleBulkUsers.map(async (user) => ({
        id: user.id,
        result: await adminService.lockUser(user.id, 'Tạm ngưng công tác / Nghỉ việc'),
      })),
    )
    const failed = results.filter(({ result }) => !result.success)
    const succeededIds = results.filter(({ result }) => result.success).map(({ id }) => id)
    setSelectedUserIds((selected) => selected.filter((id) => !succeededIds.includes(id)))
    if (failed.length) {
      setBulkLockError(failed.map(({ result }) => result.error).filter(Boolean).join(' '))
    } else {
      setIsBulkLockOpen(false)
    }
    setIsBulkLocking(false)
  }

  const handleToggleSelectUser = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header (S14-01 & S14-05) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold text-neutral-500 mb-1">Quản trị hệ thống / Quản lý Người dùng</div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">
              Quản lý Người dùng
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700">
              {users.length} tài khoản
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Quản lý tài khoản, khóa hoặc mở khóa truy cập và phân vai trò.
          </p>
        </div>

        <button type="button" onClick={() => setIsCreateOpen(true)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-whiteboard text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer shrink-0">
          <Icon name="plus" size={16} /> Thêm người dùng
        </button>
      </div>

      {/* KPI Overview Cards (S14-05) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">
              Tổng tài khoản
            </span>
            <span className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 block">
              {users.length}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary-50 dark:bg-primary-900/60 text-primary-700 dark:text-primary-400 flex items-center justify-center">
            <Icon name="users" size={22} />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-center justify-between">
          <div><span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">Đang hoạt động</span><span className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 block">{activeCount}</span></div>
          <div className="w-11 h-11 rounded-xl bg-success-50 dark:bg-success-900/40 text-success-700 dark:text-success-400 flex items-center justify-center"><Icon name="check-circle" size={22} /></div>
        </div>
        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-center justify-between">
          <div><span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">Đã khóa</span><span className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 block">{lockedCount}</span></div>
          <div className="w-11 h-11 rounded-xl bg-neutral-100 text-neutral-600 flex items-center justify-center"><Icon name="lock" size={22} /></div>
        </div>

        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 block">
              Quản trị viên (Admin)
            </span>
            <span className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 block">
              {adminCount}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-danger-50 dark:bg-danger-900/60 text-danger-600 dark:text-danger-400 flex items-center justify-center">
            <Icon name="shield" size={22} />
          </div>
        </div>
      </div>

      {/* Filter / Action Bar (S14-01 & S14-05) */}
      <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px]">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
              <Icon name="search" size={16} />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Tìm theo họ tên, email..."
              className="w-full pl-9 pr-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* Role Filter */}
          <DropdownSelect
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value)
              setCurrentPage(1)
            }}
            className="px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-700 dark:text-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
          >
            <option value="all">Vai trò: Tất cả</option>
            <option value="admin">Quản trị viên (Admin)</option>
            <option value="manager">Quản lý (Manager)</option>
            <option value="member">Thành viên (Member)</option>
          </DropdownSelect>

          {/* Status Filter */}
          <DropdownSelect
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setCurrentPage(1)
            }}
            className="px-3 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-700 dark:text-neutral-300 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="active">Đang hoạt động</option>
            <option value="locked">Đã khóa</option>
          </DropdownSelect>

          {/* Reset button */}
          {(searchTerm || roleFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 rounded-xl text-xs font-medium border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5 cursor-pointer shrink-0"
              title="Đặt lại bộ lọc"
            >
              <Icon name="refresh" size={14} />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
        {selectedUserIds.length > 0 && (
          <button
            type="button"
            onClick={() => { setBulkLockError(null); setIsBulkLockOpen(true) }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-danger-600 hover:bg-danger-700 text-whiteboard text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Icon name="lock" size={14} />
            Khóa đã chọn ({selectedUserIds.length})
          </button>
        )}

      </div>

      {/* Users Table (S14-01 & S14-05) */}
      <div className="bg-whiteboard dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/50 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={paginatedUsers.some((user) => user.role !== 'admin') && paginatedUsers.filter((user) => user.role !== 'admin').every((user) => selectedUserIds.includes(user.id))}
                    disabled={!paginatedUsers.some((user) => user.role !== 'admin')}
                    onChange={handleToggleSelectAll}
                    className="rounded text-primary-600 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4">Người dùng / Định danh</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Vai trò</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 hidden md:table-cell whitespace-nowrap min-w-[150px]">Ngày tạo tài khoản</th>
                <th className="py-3 px-4 hidden lg:table-cell">Dự án tham gia</th>
                <th className="py-3 px-4 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-neutral-400">
                    <Icon name="users" size={36} className="mx-auto mb-2 opacity-40" />
                    <p className="font-medium text-xs">Không tìm thấy người dùng nào phù hợp</p>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const isChecked = selectedUserIds.includes(u.id)
                  const isSelf = u.isSelf || u.email === 'quocbao.admin@scrumban.io'

                  return (
                    <tr
                      key={u.id}
                      className={cn(
                        'hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition-colors',
                        isChecked && 'bg-primary-50/40 dark:bg-primary-950/20',
                      )}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={u.role !== 'admin' && isChecked}
                          disabled={u.role === 'admin'}
                          onChange={() => handleToggleSelectUser(u.id)}
                          aria-label={u.role === 'admin' ? `Không thể chọn quản trị viên ${u.name}` : `Chọn ${u.name}`}
                          title={u.role === 'admin' ? 'Không thể chọn tài khoản Admin để khóa' : undefined}
                          className="rounded text-primary-600 enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                        />
                      </td>

                      {/* User identity & avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              'w-8 h-8 rounded-full text-whiteboard flex items-center justify-center font-bold text-xs shrink-0',
                              u.bgColor || 'bg-neutral-700',
                            )}
                          >
                            {u.avatarCode}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-neutral-900 dark:text-neutral-100">
                                {u.name}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-300">
                                  BẠN
                                </span>
                              )}
                              {u.isOwner && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-danger-100 text-danger-800 dark:bg-danger-900 dark:text-danger-300">
                                  Chính chủ
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-neutral-400 font-mono">
                              ID: {u.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3 px-4 font-mono text-neutral-600 dark:text-neutral-300 text-[11px]">
                        {u.email}
                      </td>

                      {/* Role badge */}
                      <td className="py-3 px-4">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none',
                            u.role === 'admin' &&
                              'bg-danger-50 text-danger-700 dark:bg-danger-900/60 dark:text-danger-300 border border-danger-200 dark:border-danger-900',
                            u.role === 'manager' &&
                              'bg-primary-50 text-primary-700 dark:bg-primary-900/60 dark:text-primary-300 border border-primary-200 dark:border-primary-900',
                            u.role === 'member' &&
                              'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700',
                          )}
                        >
                          <span
                            className={cn(
                              'w-1.5 h-1.5 rounded-full',
                              u.role === 'admin' && 'bg-danger-600',
                              u.role === 'manager' && 'bg-primary-600',
                              u.role === 'member' && 'bg-neutral-400',
                            )}
                          />
                          <span>
                            {u.role === 'admin'
                              ? 'Admin'
                              : u.role === 'manager'
                              ? 'Manager'
                              : 'Member'}
                          </span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {u.status === 'active' ? (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-100 px-2.5 py-1 text-[11px] font-semibold leading-none text-success-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-success-700" />
                            <span>Hoạt động</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold leading-none text-neutral-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-500" />
                            <span>Đã khóa</span>
                          </span>
                        )}
                      </td>

                      {/* Account Created */}
                      <td className="py-3 px-4 hidden md:table-cell text-[11px] text-neutral-600 dark:text-neutral-400">
                        {u.createdAt}
                      </td>

                      {/* Projects */}
                      <td className="py-3 px-4 hidden lg:table-cell text-[11px] text-neutral-600 dark:text-neutral-400">
                        {u.projectAccess}
                      </td>

                      {/* Action buttons */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* <button
                            type="button"
                            onClick={() => {}}
                            className="px-2 py-1 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 rounded text-xs font-medium cursor-pointer"
                          >
                            Sửa
                          </button> */}

                          {u.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => handleLockClick(u)}
                              className={cn(
                                'px-2 py-1 rounded text-xs font-semibold transition-colors cursor-pointer',
                                isSelf
                                  ? 'text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300'
                                  : 'text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-900/50',
                              )}
                              title={isSelf ? 'Không thể khóa tài khoản chính mình' : 'Khóa tài khoản'}
                            >
                              Khóa
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setTargetUnlockUser(u)}
                              className="px-2 py-1 rounded text-xs font-semibold text-success-600 dark:text-success-400 hover:bg-success-50 dark:hover:bg-success-900/50 flex items-center gap-1 cursor-pointer"
                              title="Mở khóa tài khoản"
                            >
                              <Icon name="unlock" size={13} />
                              <span>Mở khóa</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Row (S14-01 & S14-05) */}
        <div className="p-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
          <div>
            Hiển thị <strong>{(currentPage - 1) * pageSize + 1}</strong> -{' '}
            <strong>{Math.min(currentPage * pageSize, filteredUsers.length)}</strong> của{' '}
            <strong>{filteredUsers.length}</strong> người dùng
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
            >
              Trước
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCurrentPage(p)}
                className={cn(
                  'w-8 h-8 rounded-lg font-semibold cursor-pointer transition-colors',
                  currentPage === p
                    ? 'bg-success-700 text-whiteboard'
                    : 'border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300',
                )}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-medium"
            >
              Sau
            </button>
          </div>
        </div>
      </div>

      {/* Root Administrator Protection Rule (S14-05) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-success-100 dark:bg-success-900/60 text-success-700 dark:text-success-400 flex items-center justify-center shrink-0">
            <Icon name="shield" size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Quy tắc bảo vệ phân quyền Root Administrator
            </h4>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-2xl leading-relaxed">
              Hệ thống bắt buộc duy trì tối thiểu 1 Quản trị viên đang kích hoạt để kiểm soát phân quyền công ty. Mọi hành động tự hạ cấp hoặc khóa chính mình bị chặn ở tầng dữ liệu.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNavigateToPermissions}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 shrink-0 cursor-pointer shadow-xs"
        >
          Xem tài liệu phân quyền
        </button>
      </div>

      {/* Security Policies Overview (S14-01) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-900/60 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
            <Icon name="shield" size={18} />
          </div>
          <div>
            <h5 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
              Chính sách 2FA
            </h5>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
              Bắt buộc đối với vai trò Quản trị viên và Quản lý dự án.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-warning-50 dark:bg-warning-900/60 text-warning-700 dark:text-warning-400 flex items-center justify-center shrink-0">
            <Icon name="clock" size={18} />
          </div>
          <div>
            <h5 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
              Thời hạn phiên đăng nhập
            </h5>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
              Hết hạn sau 8 giờ làm việc liên tục hoặc 30 phút không hoạt động.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-tertiary-50 dark:bg-tertiary-900/60 text-tertiary-600 dark:text-tertiary-400 flex items-center justify-center shrink-0">
            <Icon name="mail" size={18} />
          </div>
          <div>
            <h5 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
              Thư mời tham gia
            </h5>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
              Liên kết kích hoạt tài khoản có hiệu lực trong vòng 48 giờ.
            </p>
          </div>
        </div>
      </div>

      {/* ── MODALS ── */}
      <CreateUserModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreateUser={(payload) => {
          return adminService.createUser(payload)
        }}
      />

      <LockUserModal
        isOpen={!!targetLockUser}
        onClose={() => setTargetLockUser(null)}
        user={targetLockUser}
        onConfirmLock={(userId, reason, auditNote) => {
          return adminService.lockUser(userId, reason, auditNote)
        }}
      />

      <UnlockUserModal
        isOpen={!!targetUnlockUser}
        onClose={() => setTargetUnlockUser(null)}
        user={targetUnlockUser}
        onConfirmUnlock={(userId) => {
          return adminService.unlockUser(userId)
        }}
      />

      <SelfLockErrorModal
        isOpen={isSelfLockErrorOpen}
        onClose={() => setIsSelfLockErrorOpen(false)}
      />

      {isBulkLockOpen && (
        <div onClick={(event) => { if (event.target === event.currentTarget && !isBulkLocking) setIsBulkLockOpen(false) }} className="fixed inset-0 z-[80] flex items-center justify-center bg-neutral-900/60 p-4 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-labelledby="bulk-lock-title" className="w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 bg-whiteboard shadow-2xl">
            <div className="flex items-start gap-3 border-b border-neutral-200 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-100 text-danger-700"><Icon name="alert-triangle" size={20} /></span>
              <div className="min-w-0 flex-1">
                <h2 id="bulk-lock-title" className="text-base font-bold text-neutral-900">Khóa các tài khoản đã chọn?</h2>
                <p className="mt-0.5 text-xs font-medium text-danger-700">Hành động bảo mật quản trị</p>
              </div>
              <button type="button" onClick={() => setIsBulkLockOpen(false)} disabled={isBulkLocking} aria-label="Đóng" className="rounded p-1 text-neutral-500 hover:bg-neutral-100"><Icon name="close" size={18} /></button>
            </div>
            <div className="space-y-4 p-5">
              <p className="text-sm text-neutral-700">Bạn sắp khóa <strong>{eligibleBulkUsers.length}</strong> tài khoản. Admin và tài khoản đã khóa sẽ được bỏ qua.</p>
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-neutral-200 bg-paper-50 p-3">
                {eligibleBulkUsers.map((user) => <div key={user.id} className="flex items-center justify-between gap-3 text-xs"><span className="font-semibold text-neutral-800">{user.name}</span><span className="truncate text-neutral-500">{user.email}</span></div>)}
                {!eligibleBulkUsers.length && <p className="text-xs text-neutral-500">Không có tài khoản đang hoạt động để khóa.</p>}
              </div>
              <div className="rounded-xl border-l-4 border-danger-500 bg-danger-50 p-3 text-xs leading-relaxed text-danger-900">Người dùng bị khóa sẽ bị đăng xuất khỏi các phiên làm việc và không thể truy cập cho đến khi được mở khóa.</div>
              <div className="text-xs text-neutral-700"><span className="font-semibold">Lý do khóa:</span> Tạm ngưng công tác / Nghỉ việc</div>
              {bulkLockError && <p role="alert" className="text-xs text-danger-700">Một số tài khoản chưa khóa được: {bulkLockError}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-neutral-200 bg-paper-50 p-4">
              <button type="button" onClick={() => setIsBulkLockOpen(false)} disabled={isBulkLocking} className="rounded-xl border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-paper-200 disabled:opacity-50">Hủy</button>
              <button type="button" onClick={handleBulkLock} disabled={!eligibleBulkUsers.length || isBulkLocking} className="inline-flex items-center gap-1.5 rounded-xl bg-danger-700 px-4 py-2 text-xs font-semibold text-whiteboard hover:bg-danger-800 disabled:opacity-50">
                <Icon name="lock" size={14} />{isBulkLocking ? 'Đang khóa...' : 'Xác nhận khóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
