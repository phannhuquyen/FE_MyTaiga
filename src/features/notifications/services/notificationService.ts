import { allPages } from '@/lib/allPages'
import type {
  NotificationItem,
  NotificationFilterOptions,
  ActivityItem,
} from '../types'
import { projectService } from '@/features/projects/services/projectService'
import { api, type NotificationData } from '@/services/api'
import { toDateInputValue } from '@/lib/dates'

export function resolveNotificationLink(targetLink?: string): string {
  if (!targetLink) return ''
  const projectScopedPrefixes = [
    '/kanban',
    '/sprints',
    '/epics',
    '/bugs',
    '/backlog',
    '/metrics',
    '/members',
    '/dashboard',
    '/chat',
  ]
  const matched = projectScopedPrefixes.some((p) => targetLink.startsWith(p))
  if (matched) {
    const activeId = projectService.getActiveProjectId()
    return activeId ? `/projects/${activeId}${targetLink}` : '/projects'
  }
  return targetLink
}

const INITIAL_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    dateGroup: 'HÔM NAY',
    dateString: '28/10/2024',
    time: '14:32',
    actor: {
      name: 'Minh Quân',
      avatar: 'MQ',
      role: 'Tech Lead',
    },
    actionType: 'task_complete',
    title: 'Đã cập nhật tiến độ Subtask "Viết script k6 load test" thành',
    badge: {
      text: 'Hoàn thành',
      variant: 'success',
    },
    targetCode: '#TASK-241',
    metaInfo: 'Subtasks: 4/4 hoàn thành  |  Đã giải phóng 3 Story Points',
  },
  {
    id: 'act-2',
    dateGroup: 'HÔM NAY',
    dateString: '28/10/2024',
    time: '14:15',
    actor: {
      name: 'Thu Hà',
      avatar: 'TH',
      role: 'Frontend Engineer',
    },
    actionType: 'mention_comment',
    title: 'Đã gửi bình luận và nhắc tên @Minh Quân trong #TASK-241',
    targetCode: '#TASK-241',
    quote:
      '"API authentication endpoint đã deploy staging, nhờ bạn chạy k6 test xác thực token load spike giúp team nhé."',
  },
  {
    id: 'act-3',
    dateGroup: 'HÔM NAY',
    dateString: '28/10/2024',
    time: '11:20',
    actor: {
      name: 'Thùy Trang',
      avatar: 'TT',
      role: 'Scrum Master',
    },
    actionType: 'wip_warning',
    title: 'Đã kéo thẻ #TASK-248 từ "Cần làm" sang "Đang làm"',
    targetCode: '#TASK-248',
    warningBanner:
      'Kích hoạt cảnh báo vượt giới hạn WIP cột "Đang làm" (Hiện tại: 5/4 thẻ tối đa).',
  },
  {
    id: 'act-4',
    dateGroup: 'HÔM QUA',
    dateString: '27/10/2024',
    time: '16:45',
    actor: {
      name: 'Tuấn Kiệt',
      avatar: 'TK',
      role: 'Backend Dev',
    },
    actionType: 'bug_report',
    title:
      'Đã tạo báo cáo lỗi mới #BUG-104: "Xung đột WebSocket khi hai thành viên cùng kéo một thẻ"',
    targetCode: '#BUG-104',
    badge: {
      text: 'Mức độ: Nghiêm trọng',
      variant: 'danger',
    },
    metaInfo: 'Gán cho: Minh Quân',
  },
  {
    id: 'act-5',
    dateGroup: 'HÔM QUA',
    dateString: '27/10/2024',
    time: '09:10',
    actor: {
      name: 'Hệ thống',
      avatar: 'SYS',
      role: 'SYSTEM BOT',
      isBot: true,
    },
    actionType: 'system_alert',
    title:
      'Hệ thống phát cảnh báo tự động: Tác vụ #TASK-218 đã quá hạn 1 ngày theo kế hoạch Sprint 14.',
    targetCode: '#TASK-218',
    metaInfo: 'Hạn chót ban đầu: 26/10/2024. Trạng thái hiện tại: Đang thực hiện.',
  },
  {
    id: 'act-6',
    dateGroup: '25/10/2024',
    dateString: '25/10/2024',
    time: '15:00',
    actor: {
      name: 'Minh Quân',
      avatar: 'MQ',
      role: 'Tech Lead',
    },
    actionType: 'epic_link',
    title: 'Đã liên kết 3 PBI vào Epic #EPIC-04: "Nâng cấp bảo mật & OAuth2"',
    targetCode: '#EPIC-04',
    linkedCodes: ['#TASK-241', '#TASK-242', '#TASK-244'],
  },
]

class NotificationService {
  private notifications: NotificationItem[] = []
  private activities: ActivityItem[] = [...INITIAL_ACTIVITIES]
  private listeners: Array<() => void> = []

  subscribe(listener: () => void) {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener)
    }
  }

  private notify() {
    this.listeners.forEach((l) => l())
  }

  /**
   * Tải danh sách thông báo từ API Backend
   */
  async fetchFromApi(): Promise<NotificationItem[]> {
    try {
      const items = await allPages(page => api.notifications.list({ page, pageSize: 100 }))
      {
        this.notifications = items.map((n: NotificationData) => {
          let category: NotificationItem['category'] = 'mention'
          let categoryLabel = 'Thông báo'
          const typeUpper = (n.type || '').toUpperCase()

          if (typeUpper.includes('WIP')) {
            category = 'wip_alert'
            categoryLabel = 'Giới hạn WIP'
          } else if (typeUpper.includes('DEADLINE')) {
            category = 'deadline'
            categoryLabel = 'Sắp đến hạn'
          } else if (typeUpper.includes('BUG')) {
            category = 'bug'
            categoryLabel = 'Lỗi (Bug)'
          } else if (typeUpper.includes('SPRINT')) {
            category = 'sprint'
            categoryLabel = 'Sprint'
          } else if (typeUpper.includes('ATTACHMENT')) {
            category = 'attachment'
            categoryLabel = 'Tệp đính kèm'
          }

          const refType = (n.refType || '').toUpperCase()
          const refId = n.refId
          let targetLink = '/notifications'
          if (refId && ['TASK', 'WORK_ITEM'].includes(refType)) targetLink = `/kanban?id=${refId}`
          else if (refId && refType === 'BUG') targetLink = `/bugs?id=${refId}`
          else if (refId && ['PBI', 'BACKLOG', 'PRODUCT_BACKLOG_ITEM'].includes(refType)) targetLink = `/backlog?id=${refId}`
          else if (refId && refType === 'EPIC') targetLink = `/epics?id=${refId}`
          else if (refId && refType === 'SPRINT') targetLink = `/sprints?id=${refId}`
          else if (refType === 'CHAT' || typeUpper.includes('CHAT')) targetLink = '/chat'
          else if (typeUpper.includes('WIP')) targetLink = '/kanban'
          else if (typeUpper.includes('SPRINT')) targetLink = '/sprints'
          else if (typeUpper.includes('BUG')) targetLink = '/bugs'

          return {
            id: String(n.notificationId),
            title: n.title,
            message: n.content ?? n.title,
            category,
            categoryLabel,
            actor: {
              name: n.actorName || 'Chưa có dữ liệu người thực hiện',
              avatar: n.actorAvatarCode || '?',
              avatarUrl: n.actorAvatarUrl,
              role: n.actorRole || 'Chưa có thông tin vai trò',
            },
            targetCode: n.refType && n.refId ? `#${n.refType}-${n.refId}` : undefined,
            targetType: (refType.toLowerCase() || 'task') as NotificationItem['targetType'],
            targetLink,
            timestamp: new Date(n.createdAt).toLocaleDateString('vi-VN'),
            createdAt: n.createdAt,
            isRead: n.isRead,
            isUrgent: n.isUrgent ?? (typeUpper.includes('WIP') || typeUpper.includes('URGENT')),
          }
        })
        this.notify()
      }
    } catch (err) {
      console.warn('⚠️ [NotificationService] Lỗi gọi API notifications:', err)
    }
    return this.notifications
  }

  /**
   * Tải nhật ký hoạt động của dự án từ API Backend
   */
  async fetchActivitiesFromApi(
    projectId: number,
    { startDate = '', endDate = '', signal }: { startDate?: string; endDate?: string; signal?: AbortSignal } = {},
  ): Promise<ActivityItem[]> {
    try {
      const pageSize = 50
      const first = await api.activityLogs.listByProject(projectId, { page: 1, pageSize })
      let rows = first.data.items || []
      const activities: ActivityItem[] = []


      let fetchedRows = 0
      for (let page = 1; rows.length && !signal?.aborted; page++) {
        fetchedRows += rows.length
        let reachedStart = false
        for (const a of rows) {
          const dt = new Date(a.createdAt)
          const dateString = dt.toLocaleDateString('vi-VN')
          const day = toDateInputValue(dateString)
          if (startDate && day && day < startDate) {
            reachedStart = true
            break
          }
          if ((startDate || endDate) && (!day || (endDate && day > endDate))) continue
          const isToday = dt.toDateString() === new Date().toDateString()
          activities.push({
            id: String(a.activityLogId),
            dateGroup: isToday ? 'HÔM NAY' : dateString,
            dateString,
            time: dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
            actor: {
              name: a.userName || `Thành viên #${a.userId}`,
              avatar: a.userAvatarCode || '?',
              avatarUrl: a.userAvatarUrl,
              role: a.userRole || 'Chưa có thông tin vai trò',
            },
            rawAction: a.action, entityType: a.entityType, actorId: a.userId, createdAt: a.createdAt,
            actionType: a.action === 'TASK_MOVED' && (a.changes?.status?.to === 'DONE' || /->\s*DONE(?:;|$)/.test(a.description || '')) ? 'task_complete'
              : a.action === 'BUG_CREATED' ? 'bug_report'
              : a.action.startsWith('COMMENT_') ? 'mention_comment'
              : a.action.startsWith('WIP_') ? 'wip_warning'
              : a.action.includes('LINK') && a.entityType === 'EPIC' ? 'epic_link' : 'other',
            title: a.description || a.action,
            targetCode: a.entityId ? `#${a.entityType}-${a.entityId}` : undefined,
            metaInfo: `Hành động: ${a.action}`,
          })
        }
        if (reachedStart || !Number.isFinite(first.data.total) || fetchedRows >= first.data.total) break
        const next = await api.activityLogs.listByProject(projectId, { page: page + 1, pageSize })
        rows = next.data.items || []
      }
      if (signal?.aborted) return []
      if (!startDate && !endDate) {
        this.activities = activities
        this.notify()
      }
      return activities
    } catch (err) {
      if (signal) throw err
      console.warn('⚠️ [NotificationService] Lỗi gọi API activityLogs:', err)
    }
    return this.activities
  }

  getNotifications(options: NotificationFilterOptions = {}) {
    let result = [...this.notifications]

    if (options.category) {
      if (options.category === 'unread') {
        result = result.filter((n) => !n.isRead)
      } else if (options.category === 'mention') {
        result = result.filter((n) => n.category === 'mention')
      } else if (options.category === 'deadline_wip') {
        result = result.filter((n) => n.category === 'deadline' || n.category === 'wip_alert')
      }
    }

    if (options.timeRange && options.timeRange !== 'all') {
      const days = Number.parseInt(options.timeRange, 10)
      const cutoff = Date.now() - days * 86400000
      result = result.filter(item => new Date(item.createdAt).getTime() >= cutoff)
    }

    if (options.search?.trim()) {
      const q = options.search.trim().toLowerCase()
      result = result.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.message.toLowerCase().includes(q) ||
          (n.targetCode && n.targetCode.toLowerCase().includes(q)),
      )
    }

    return result
  }

  getUnreadCount(): number {
    return this.notifications.filter((n) => !n.isRead).length
  }

  getRecentNotifications(limit = 6): NotificationItem[] {
    return this.notifications.slice(0, limit)
  }

  getUrgentNotifications(): NotificationItem[] {
    return this.notifications.filter((n) => n.isUrgent)
  }

  async markAsRead(id: string) {
    const numId = /^\d+$/.test(id) ? Number(id) : NaN
    if (numId > 0) {
      try {
        await api.notifications.markAsRead(numId)
      } catch {
        return false
      }
    }
    this.notifications = this.notifications.map((n) =>
      n.id === id ? { ...n, isRead: true } : n,
    )
    this.notify()

    return true
  }

  async toggleRead(id: string) {
    const current = this.notifications.find(n => n.id === id)
    if (current && !current.isRead && /^\d+$/.test(id)) return this.markAsRead(id)
    this.notifications = this.notifications.map((n) =>
      n.id === id ? { ...n, isRead: !n.isRead } : n,
    )
    this.notify()
  }

  async markAllAsRead() {
    if (this.notifications.some(n => /^\d+$/.test(n.id))) {
      try {
        await api.notifications.markAllAsRead()
      } catch {
        return false
      }
    }
    this.notifications = this.notifications.map((n) => ({ ...n, isRead: true }))
    this.notify()
    return true
  }


  getActivities(): ActivityItem[] {
    return [...this.activities]
  }

  getActivityStats(items: ActivityItem[] = this.activities) {
    return {
      totalEvents: items.length,
      tasksCompleted: items.filter(item => item.actionType === 'task_complete').length,
      newBugs: items.filter(item => item.rawAction === 'BUG_CREATED' || (!item.rawAction && item.actionType === 'bug_report')).length,
      wipViolations: items.some(item => item.rawAction === 'WIP_LIMIT_EXCEEDED') ? items.filter(item => item.rawAction === 'WIP_LIMIT_EXCEEDED').length : null,
    }
  }
}

export const notificationService = new NotificationService()
