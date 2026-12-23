import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { adminService } from './services/adminService'
import { UserManagementTab } from './components/UserManagementTab'
import { RolePermissionsTab } from './components/RolePermissionsTab'
import { SystemSettingsTab } from './components/SystemSettingsTab'
import { AuditLogsTab } from './components/AuditLogsTab'

export type AdminTab = 'users' | 'permissions' | 'settings' | 'logs'

export function AdminPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const getTabFromPath = (): AdminTab => {
    if (location.pathname.includes('/admin/roles')) return 'permissions'
    if (location.pathname.includes('/admin/settings')) return 'settings'
    if (location.pathname.includes('/admin/logs')) return 'logs'
    if (location.pathname.includes('/admin/users')) return 'users'
    const qTab = searchParams.get('tab') as AdminTab
    return qTab && ['users', 'permissions', 'settings', 'logs'].includes(qTab) ? qTab : 'users'
  }

  const activeTab = getTabFromPath()
  const [, setTick] = useState(0)
  useEffect(() => adminService.subscribe(() => setTick((tick) => tick + 1)), [])

  const handleTabChange = (tab: AdminTab) => {
    const routeMap: Record<AdminTab, string> = {
      users: '/admin/users',
      permissions: '/admin/roles',
      settings: '/admin/settings',
      logs: '/admin/logs',
    }
    navigate(routeMap[tab])
  }

  return (
    <div className="min-h-full bg-paper-100 text-neutral-800">
      <main className="p-4 sm:p-8 max-w-[1600px] mx-auto">
        {activeTab === 'users' && <UserManagementTab onNavigateToPermissions={() => handleTabChange('permissions')} />}
        {activeTab === 'permissions' && <RolePermissionsTab />}
        {activeTab === 'settings' && <SystemSettingsTab />}
        {activeTab === 'logs' && <AuditLogsTab />}
      </main>
    </div>
  )
}

export default AdminPage
