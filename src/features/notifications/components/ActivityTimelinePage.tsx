import { DropdownSelect } from '@/components/ui'
import { useProjectName } from '@/features/projects/useProjectName'
import { Avatar } from '@/components/ui/Avatar'
import { DateInput } from '@/components/ui/DateInput'
import { useState, useMemo, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '@/components/ui'
import { notificationService } from '../services/notificationService'
import { projectService } from '@/features/projects/services/projectService'
import type { ActivityItem } from '../types'
import { cn } from '@/lib/utils'
import { dateOrderError } from '@/lib/dates'

const emptyRange = { startDate: '', endDate: '' }
const dateInputClass = 'px-2 py-2 bg-paper-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-primary-500 aria-invalid:border-danger-500'

export function ActivityTimelinePage() {
  const { projectId } = useParams<{ projectId: string }>()
  const [actorFilter, setActorFilter] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [isExporting, setIsExporting] = useState(false)
  const [draftRange, setDraftRange] = useState(emptyRange)
  const [appliedRange, setAppliedRange] = useState(emptyRange)
  const [result, setResult] = useState<{ key: string; items: ActivityItem[]; error?: string } | null>(null)

  const numericProjectId = projectId ? parseInt(projectId, 10) : (projectService.getActiveProjectId() ?? undefined)
  const projectName = useProjectName(numericProjectId)
  const { startDate, endDate } = appliedRange
  const requestKey = `${numericProjectId}:${startDate}:${endDate}`
  const currentResult = result?.key === requestKey ? result : null
  const isDateRangeInvalid = Boolean(draftRange.startDate && draftRange.endDate && draftRange.endDate < draftRange.startDate)
  const hasDateFilter = Boolean(startDate || endDate)

  useEffect(() => {
    if (!numericProjectId) return
    const controller = new AbortController()
    notificationService.fetchActivitiesFromApi(numericProjectId, { ...appliedRange, signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, items })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key: requestKey, items: [], error: 'Không thể tải nhật ký hoạt động. Vui lòng thử lại.' })
      })
    return () => controller.abort()
  }, [numericProjectId, appliedRange, requestKey])


  // Filter activities
  const filteredActivities = useMemo(() => {
    return (currentResult?.items ?? []).filter((act) => {
      if (actorFilter !== 'all' && act.actor.name !== actorFilter) return false
      if (actionFilter !== 'all' && act.actionType !== actionFilter) return false
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase()
        const matchTitle = act.title.toLowerCase().includes(q)
        const matchActor = act.actor.name.toLowerCase().includes(q)
        const matchCode = act.targetCode?.toLowerCase().includes(q)
        if (!matchTitle && !matchActor && !matchCode) return false
      }
      return true
    })
  }, [currentResult, actorFilter, actionFilter, searchTerm])

  const stats = notificationService.getActivityStats(filteredActivities)

  // Group by dateGroup
  const grouped = useMemo(() => {
    const map = new Map<string, { dateString: string; items: ActivityItem[] }>()
    filteredActivities.forEach((act) => {
      const group = map.get(act.dateGroup)
      if (!group) {
        map.set(act.dateGroup, { dateString: act.dateString, items: [act] })
      } else {
        group.items.push(act)
      }
    })
    return Array.from(map.entries())
  }, [filteredActivities])

  const handleExportCsv = () => {
    setIsExporting(true)
    setTimeout(() => {
      const csvContent =
        'data:text/csv;charset=utf-8,Mã,Thời gian,Người thực hiện,Hành động,Chi tiết\n' +
        filteredActivities
          .map(
            (a) =>
              `"${a.targetCode || ''}","${a.dateString} ${a.time}","${a.actor.name}","${a.title}","${a.metaInfo || ''}"`,
          )
          .join('\n')
      const encodedUri = encodeURI(csvContent)
      const link = document.createElement('a')
      link.setAttribute('href', encodedUri)
      link.setAttribute('download', `activity_log_${Date.now()}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setIsExporting(false)
    }, 600)
  }

  const getActionDotColor = (type: ActivityItem['actionType']) => {
    switch (type) {
      case 'task_complete':
      case 'epic_link':
        return 'bg-success-500'
      case 'mention_comment':
        return 'bg-sky-500'
      case 'wip_warning':
        return 'bg-warning-500'
      case 'bug_report':
        return 'bg-neutral-600'
      case 'system_alert':
        return 'bg-danger-500'
      default:
        return 'bg-primary-500'
    }
  }

  if (!numericProjectId) return <p role="status" className="p-6">Vui lòng chọn dự án để xem hoạt động.</p>

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header (S12-05) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 mb-1">
            <span>{projectName}</span>
            <span>/</span>
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">
              Nhật ký hoạt động
            </span>
          </div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-100">
            Lịch sử hoạt động dự án
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Ghi nhận đầy đủ và minh bạch mọi thay đổi trên bảng Kanban, Backlog, Sprint và Lỗi.
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isExporting || !currentResult || Boolean(currentResult.error)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-whiteboard dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Icon name="download" size={16} />
            <span>{isExporting ? 'Đang xuất CSV...' : 'Xuất nhật ký CSV'}</span>
          </button>
        </div>
      </div>

      {/* Filter toolbar (S12-05) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-whiteboard dark:bg-neutral-900 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-xs text-xs">
        {/* User filter */}
        <div className="relative">
          <DropdownSelect
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            className="w-full pl-8 pr-7 py-2 bg-paper-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-700 dark:text-neutral-300 appearance-none focus:outline-none focus:ring-1 focus:ring-primary-500 cursor-pointer"
          >
            <option value="all">Người thực hiện: Tất cả thành viên</option>
            {Array.from(new Set((currentResult?.items ?? []).map(item => item.actor.name))).map(name => <option key={name} value={name}>{name}</option>)}
          </DropdownSelect>
          <span className="absolute left-2.5 top-2.5 text-neutral-400 pointer-events-none">
            <Icon name="user" size={14} />
          </span>
          <span className="absolute right-2.5 top-2.5 text-neutral-400 pointer-events-none">
            <Icon name="chevron-down" size={14} />
          </span>
        </div>

        {/* Action filter */}
        <div className="relative">
          <DropdownSelect
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full pl-8 pr-7 py-2 bg-paper-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-700 dark:text-neutral-300 appearance-none focus:outline-none focus:ring-1 focus:ring-primary-500 cursor-pointer"
          >
            <option value="all">Loại hoạt động: Tất cả</option>
            <option value="task_complete">Hoàn thành tác vụ</option>
            <option value="mention_comment">Bình luận & Thảo luận</option>
            <option value="wip_warning">Giới hạn WIP</option>
            <option value="bug_report">Báo cáo lỗi</option>
            <option value="epic_link">Liên kết Epic</option>
            <option value="other">Hoạt động khác</option>
          </DropdownSelect>
          <span className="absolute left-2.5 top-2.5 text-neutral-400 pointer-events-none">
            <Icon name="filter" size={14} />
          </span>
          <span className="absolute right-2.5 top-2.5 text-neutral-400 pointer-events-none">
            <Icon name="chevron-down" size={14} />
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
            <Icon name="search" size={14} />
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo mã #TASK, hành động"
            className="w-full pl-8 pr-3 py-2 bg-paper-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-primary-500 placeholder:text-neutral-400"
          />
        </div>

        <form
          className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (!isDateRangeInvalid) {
              setResult(null)
              setAppliedRange({ ...draftRange })
            }
          }}
        >
          <label className="min-w-36 flex-1 sm:flex-none">
            <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Ngày bắt đầu</span>
            <DateInput className={dateInputClass} value={draftRange.startDate}
              onChange={(event) => setDraftRange({ ...draftRange, startDate: event.target.value })} />
          </label>
          <label className="min-w-36 flex-1 sm:flex-none">
            <span className="mb-1 block font-medium text-neutral-700 dark:text-neutral-300">Ngày kết thúc</span>
            <DateInput className={dateInputClass} value={draftRange.endDate}
              aria-invalid={isDateRangeInvalid} aria-describedby={isDateRangeInvalid ? 'activity-date-error' : undefined}
              onChange={(event) => setDraftRange({ ...draftRange, endDate: event.target.value })} />
          </label>
          <button type="submit" disabled={isDateRangeInvalid} className="px-3 py-2 rounded-lg bg-primary-600 text-whiteboard font-semibold hover:bg-primary-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
            Áp dụng
          </button>
          {(hasDateFilter || draftRange.startDate || draftRange.endDate) && (
            <button type="button" className="px-3 py-2 rounded-lg border border-neutral-300 cursor-pointer" onClick={() => {
              setDraftRange(emptyRange)
              setAppliedRange(emptyRange)
            }}>
              Xóa lọc ngày
            </button>
          )}
          {isDateRangeInvalid && <p id="activity-date-error" role="alert" className="w-full text-danger-700">{dateOrderError}</p>}
        </form>
      </div>

      {/* Main 2-column layout (S12-05) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Activity Feed (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {!currentResult ? (
            <p role="status" className="p-4 text-xs text-neutral-500">Đang tải nhật ký hoạt động...</p>
          ) : currentResult.error ? (
            <p role="alert" className="p-4 text-xs text-danger-700">{currentResult.error}</p>
          ) : grouped.length === 0 ? (
            <div className="bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-8 text-center text-neutral-400 text-xs">
              <Icon name="clock" size={28} className="mx-auto mb-2 opacity-50" />
              <p>Không có hoạt động nào khớp với bộ lọc</p>
            </div>
          ) : (
            grouped.map(([groupTitle, { dateString, items }]) => (
              <div key={groupTitle} className="space-y-3">
                {/* Date Group Header */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
                    {groupTitle}
                  </span>
                  <span className="text-xs text-neutral-400">{dateString}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                    {items.length} cập nhật
                  </span>
                </div>

                {/* Event Cards */}
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="relative bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-xs transition-shadow hover:shadow-sm"
                    >
                      {/* Timeline dot */}
                      <span
                        className={cn(
                          'absolute -left-2 top-5 w-4 h-4 rounded-full border-2 border-whiteboard dark:border-neutral-900 shadow-xs flex items-center justify-center',
                          getActionDotColor(item.actionType),
                        )}
                      />

                      {/* Top row: Actor & Time */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-neutral-900 text-neutral-100 flex items-center justify-center font-bold text-xs">
                            <Avatar src={item.actor.avatarUrl} name={item.actor.name} fallback={item.actor.avatar} />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                                {item.actor.name}
                              </span>
                              <span className="px-1.5 py-0.2 text-[10px] font-medium rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500">
                                {item.actor.role}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-xs text-neutral-400 font-mono">{item.time}</span>
                      </div>

                      {/* Content line */}
                      <div className="text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed">
                        <span>{item.title}</span>{' '}
                        {item.badge && (
                          <span
                            className={cn(
                              'inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold ml-1 mr-1',
                              item.badge.variant === 'success' && 'bg-success-50 text-success-700',
                              item.badge.variant === 'danger' && 'bg-danger-50 text-danger-700',
                              item.badge.variant === 'warning' && 'bg-warning-50 text-warning-700',
                            )}
                          >
                            ● {item.badge.text}
                          </span>
                        )}
                        {item.targetCode && (
                          <Link
                            to={item.targetCode.startsWith('#BUG') ? '/bugs' : '/kanban'}
                            className="font-mono text-primary-600 dark:text-primary-400 font-semibold hover:underline ml-1"
                          >
                            {item.targetCode}
                          </Link>
                        )}
                      </div>

                      {/* Quote block */}
                      {item.quote && (
                        <div className="mt-2.5 p-2.5 rounded-lg bg-paper-50 dark:bg-neutral-800/60 border-l-2 border-primary-500 text-xs italic text-neutral-600 dark:text-neutral-300">
                          {item.quote}
                        </div>
                      )}

                      {/* Warning banner */}
                      {item.warningBanner && (
                        <div className="mt-2.5 p-2.5 rounded-lg bg-warning-50 dark:bg-warning-900/30 border border-warning-200 dark:border-warning-900 text-warning-800 dark:text-warning-300 text-xs flex items-center gap-2">
                          <Icon name="alert-triangle" size={16} className="shrink-0" />
                          <span>{item.warningBanner}</span>
                        </div>
                      )}

                      {/* Linked codes or Meta info */}
                      {item.linkedCodes && (
                        <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
                          <Icon name="external-link" size={14} />
                          <span>Đã gắn:</span>
                          <div className="flex gap-1.5 font-mono">
                            {item.linkedCodes.map((code) => (
                              <span
                                key={code}
                                className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                              >
                                {code}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {item.metaInfo && (
                        <div className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                          {item.metaInfo}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          {/* Load more button */}
          {!hasDateFilter && <div className="text-center pt-2">
            <button
              type="button"
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700 bg-whiteboard dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 shadow-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <Icon name="refresh" size={14} />
              <span>Tải thêm hoạt động cũ hơn</span>
            </button>
          </div>}
        </div>

        {/* Right Column: Statistics & Legend (1 col) (S12-05) */}
        <div className="space-y-5">
          {/* 14 Days Stats Card */}
          <div className="bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-xs">
            <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-3">
              Thống kê theo bộ lọc
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Tổng sự kiện ghi nhận</span>
                <span className="font-bold text-neutral-900 dark:text-neutral-100 font-mono">
                  {stats.totalEvents}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Tác vụ hoàn tất</span>
                <span className="font-bold text-success-600 font-mono">{stats.tasksCompleted}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Lỗi phát hiện mới</span>
                <span className="font-bold text-danger-600 font-mono">{stats.newBugs}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Lần chạm ngưỡng WIP</span>
                <span className="font-bold text-warning-700 font-mono">{stats.wipViolations ?? '—'}</span>
              </div>
            </div>
          </div>

          {/* Color Legend Card */}
          <div className="bg-whiteboard dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-xs">
            <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-3">
              Quy ước màu Timeline
            </h3>
            <div className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-success-500 shrink-0" />
                <span>Cập nhật tác vụ, Epic, hoàn thành</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0" />
                <span>Bình luận, trao đổi, phản hồi</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-warning-500 shrink-0" />
                <span>Di chuyển trạng thái, cảnh báo WIP</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-neutral-600 shrink-0" />
                <span>Báo cáo lỗi, thay đổi tài liệu</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-danger-500 shrink-0" />
                <span>Cảnh báo quá hạn, sự cố khẩn cấp</span>
              </div>
            </div>
          </div>

          {/* Retention notice */}
          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed flex items-start gap-2.5">
            <Icon name="info" size={16} className="text-neutral-400 shrink-0 mt-0.5" />
            <p>
              Nhật ký lấy từ máy chủ theo dự án và khoảng ngày đã chọn. BE chưa công bố thời hạn lưu trữ.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ActivityTimelinePage
