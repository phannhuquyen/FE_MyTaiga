import { useAuth } from '@/features/auth/hooks/useAuth'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '@/components/ui'
import { NotificationBellDropdown } from '@/features/notifications'
import { cn } from '@/lib/utils'

export interface HeaderProps {
  onMenuToggle?: () => void
  onQuickCreate?: () => void
  searchTerm?: string
  onSearchChange?: (val: string) => void
  className?: string
}

export function Header({
  onMenuToggle,
  onQuickCreate,
  searchTerm = '',
  onSearchChange,
  className,
}: HeaderProps) {
  const { user } = useAuth()
  const location = useLocation()
  const isAdminRoute = location.pathname.startsWith('/admin')

  // Parse path segments for dynamic breadcrumb
  const pathParts = location.pathname.split('/').filter(Boolean)
  const isProjectScoped = pathParts[0] === 'projects' && pathParts.length >= 2 && !isNaN(Number(pathParts[1]))
  const projectId = isProjectScoped ? pathParts[1] : null
  const projectSubPage = isProjectScoped ? pathParts[2] || 'dashboard' : null

  const getSubPageTitle = (sub: string) => {
    switch (sub) {
      case 'dashboard': return 'Tổng quan'
      case 'backlog': return 'Backlog'
      case 'sprints': return 'Sprint'
      case 'epics': return 'Epic'
      case 'kanban': return 'Bảng Kanban'
      case 'bugs': return 'Lỗi (Bug)'
      case 'metrics': return 'Flow Metrics'
      case 'members': return 'Thành viên'
      default: return sub
    }
  }

  const getTier1Title = (path: string) => {
    switch (path) {
      case 'projects': return 'Dự án của tôi'
      case 'chat': return 'Trao đổi'
      case 'notifications': return 'Thông báo'
      case 'activity': return 'Hoạt động'
      case 'icons': return 'Thư viện Icon'
      default: return 'Không gian làm việc'
    }
  }

  return (
    <header
      className={cn(
        'h-14 bg-whiteboard/95 backdrop-blur-md border-b border-primary-100 px-4 sm:px-6 flex items-center justify-between shrink-0 gap-4 shadow-[0_1px_12px_rgb(42_24_12/0.04)]',
        className,
      )}
    >
      {/* Left: Mobile menu toggle & Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuToggle}
          className="lg:hidden p-1.5 -ml-1 text-neutral-600 hover:text-neutral-900 rounded-md hover:bg-neutral-100 cursor-pointer"
          aria-label="Mở menu"
        >
          <Icon name="menu" size={20} />
        </button>

        {/* Breadcrumb */}
        <nav
          className="flex items-center gap-1.5 text-body-sm text-neutral-500 overflow-hidden whitespace-nowrap"
          aria-label="Breadcrumb"
        >
          {isAdminRoute ? (
            <>
              <span className="flex items-center gap-1 text-neutral-600">
                <Icon name="shield" size={14} className="text-neutral-500" />
                <span>Hệ thống</span>
              </span>
              <span className="text-neutral-400">/</span>
              <span className="font-semibold text-neutral-900">Quản trị</span>
            </>
          ) : isProjectScoped ? (
            <>
              <Link to="/projects" className="hover:text-neutral-800 transition-colors cursor-pointer">
                Dự án
              </Link>
              <span className="text-neutral-400">/</span>
              <Link to={`/projects/${projectId}/dashboard`} className="hover:text-neutral-800 transition-colors cursor-pointer">
                Dự án #{projectId}
              </Link>
              <span className="text-neutral-400">/</span>
              <span className="font-semibold text-neutral-900">{getSubPageTitle(projectSubPage || 'dashboard')}</span>
            </>
          ) : (
            <>
              <span className="text-neutral-500">Không gian làm việc</span>
              <span className="text-neutral-400">/</span>
              <span className="font-semibold text-neutral-900">{getTier1Title(pathParts[0] || 'projects')}</span>
            </>
          )}
        </nav>
      </div>

      {/* Right: Quick Search, Admin Badge, Notification Bell & Create Button */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Search input with Ctrl+K shortcut badge */}
        {/* <div className="relative hidden sm:block w-64 md:w-80">
          <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-neutral-400">
            <Icon name="search" size={16} />
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={
              isAdminRoute
                ? 'Tìm kiếm tham số, tài khoản, quyền hạn...'
                : 'Tìm kiếm nhanh (Ctrl+K)...'
            }
            className="w-full pl-8 pr-3 py-1.5 text-body-sm bg-paper-50 hover:bg-whiteboard focus:bg-whiteboard border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 transition-all placeholder:text-neutral-400 text-neutral-800"
          />
        </div> */}

        {/* Notification Bell Dropdown (S12-02) */}
        <NotificationBellDropdown />

        {/* Admin Pill Badge (S14-01, S14-05, S14-06, S14-07) */}
        {isAdminRoute && (
          <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-danger-50 border border-danger-200 text-danger-700 shadow-2xs shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-danger-600" />
            <span>Admin: {user?.name ?? 'Quản trị viên'} (Quản trị viên)</span>
          </div>
        )}

        {/* + Tạo button */}
        {!isAdminRoute && (
          <button
            type="button"
            onClick={onQuickCreate}
            className="inline-flex items-center gap-1 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-whiteboard text-body-sm font-medium px-3 py-1.5 rounded transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 active:translate-y-0 shadow-sm hover:shadow-md hover:shadow-primary-500/20 cursor-pointer shrink-0"
          >
            <Icon name="plus" size={16} />
            <span>Tạo</span>
          </button>
        )}
      </div>
    </header>
  )
}
