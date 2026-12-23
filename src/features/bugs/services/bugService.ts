import { allPages } from '@/lib/allPages'
import type {
  BugItem,
  BugAttachment,
  BugComment,
  BugAssignee,
  BugFilters,
  CreateBugPayload,
  UpdateBugPayload,
  StatusTransitionResult,
  BugStatus,
  BugSeverity,
  BugPriority,
} from '../types'
import { api, type BugCommentData, type BugData } from '@/services/api'

export const AVAILABLE_ASSIGNEES: BugAssignee[] = [
  {
    id: 'user-mq',
    name: 'Minh Quân',
    email: 'quan.minh@scrumflow.io',
    role: 'Tech Lead',
    department: 'Dev',
    avatar: 'MQ',
    statusText: 'Đang phụ trách 2 bug',
    activeBugCount: 2,
    isAvailable: true,
  },
  {
    id: 'user-ta',
    name: 'Tuấn Anh',
    email: 'anh.tuan@scrumflow.io',
    role: 'QA Lead',
    department: 'QA',
    avatar: 'TA',
    statusText: 'Sẵn sàng nhận bug mới',
    activeBugCount: 1,
    isAvailable: true,
  },
  {
    id: 'user-tt',
    name: 'Thùy Trang',
    email: 'trang.thuy@scrumflow.io',
    role: 'Frontend Dev',
    department: 'Dev',
    avatar: 'TT',
    statusText: 'Đang xử lý 1 bug',
    activeBugCount: 1,
    isAvailable: true,
  },
  {
    id: 'user-hl',
    name: 'Hoàng Long',
    email: 'long.hoang@scrumflow.io',
    role: 'Backend Dev',
    department: 'Dev',
    avatar: 'HL',
    statusText: '2 bug đang xử lý',
    activeBugCount: 2,
    isAvailable: true,
  },
  {
    id: 'user-dt',
    name: 'Đỗ Thảo',
    email: 'thao.do@scrumflow.io',
    role: 'Tester',
    department: 'QA',
    avatar: 'DT',
    statusText: 'Sẵn sàng',
    activeBugCount: 0,
    isAvailable: true,
  },
  {
    id: 'user-vn',
    name: 'Văn Nam',
    email: 'nam.van@scrumflow.io',
    role: 'DevOps Engineer',
    department: 'DevOps',
    avatar: 'VN',
    statusText: 'Sẵn sàng',
    activeBugCount: 0,
    isAvailable: true,
  },
  {
    id: 'user-ld',
    name: 'Linh Đan',
    email: 'dan.linh@scrumflow.io',
    role: 'QA Engineer',
    department: 'QA',
    avatar: 'LD',
    statusText: 'Sẵn sàng',
    activeBugCount: 1,
    isAvailable: true,
  },
]

function mapStatusFromBe(s: string): BugStatus {
  switch ((s || '').toUpperCase()) {
    case 'NEW':
    case 'OPEN':
    case 'REOPENED':
      return 'new'
    case 'IN_PROGRESS':
      return 'in_progress'
    case 'RESOLVED':
      return 'resolved'
    case 'CLOSED':
      return 'closed'
    default:
      return 'new'
  }
}

function mapStatusToBe(s: string): 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' {
  switch (s) {
    case 'in_progress':
      return 'IN_PROGRESS'
    case 'resolved':
      return 'RESOLVED'
    case 'closed':
      return 'CLOSED'
    default:
      return 'NEW'
  }
}

function mapSeverityFromBe(s: string): BugSeverity {
  switch ((s || '').toUpperCase()) {
    case 'BLOCKER':
      return 'blocker'
    case 'MAJOR':
      return 'major'
    case 'MINOR':
      return 'minor'
    case 'TRIVIAL':
    default:
      return 'trivial'
  }
}

function mapSeverityToBe(s?: string): 'TRIVIAL' | 'MINOR' | 'MAJOR' | 'BLOCKER' {
  switch ((s || '').toLowerCase()) {
    case 'blocker':
      return 'BLOCKER'
    case 'major':
      return 'MAJOR'
    case 'minor':
      return 'MINOR'
    case 'trivial':
    default:
      return 'TRIVIAL'
  }
}

function mapPriorityFromBe(p: string): BugPriority {
  switch ((p || '').toUpperCase()) {
    case 'CRITICAL':
      return 'p1'
    case 'HIGH':
      return 'p2'
    case 'MEDIUM':
      return 'p3'
    case 'LOW':
    default:
      return 'p4'
  }
}

function mapPriorityToBe(p?: string): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  switch ((p || '').toLowerCase()) {
    case 'p1':
      return 'CRITICAL'
    case 'p2':
      return 'HIGH'
    case 'p3':
      return 'MEDIUM'
    case 'p4':
    default:
      return 'LOW'
  }
}

function mapBugDataToBugItem(b: BugData): BugItem {
  return {
    id: String(b.bugId),
    code: `#BUG-${b.bugId}`,
    title: b.title,
    description: b.description,
    environment: b.environment || 'Chưa có thông tin môi trường',
    dueDate: b.dueDate || undefined,
    severity: mapSeverityFromBe(b.severity),
    priority: mapPriorityFromBe(b.priority),
    status: mapStatusFromBe(b.status),
    relatedTaskId: b.taskId == null ? undefined : String(b.taskId),
    relatedTaskCode: b.taskId == null ? undefined : b.taskCode || `#TASK-${b.taskId}`,
    relatedTaskTitle: b.taskId == null ? undefined : b.taskTitle || `Task liên kết #${b.taskId}`,
    assignee: b.assigneeId
      ? {
          id: String(b.assigneeId),
          name: b.assigneeName || `Thành viên #${b.assigneeId}`,
          email: '',
          role: b.assigneeRole || 'Chưa có thông tin vai trò',
          avatar: b.assigneeAvatarCode || '?',
        }
      : undefined,
    reporter: {
      id: String(b.reporterId),
      name: b.reporterName || `User #${b.reporterId}`,
      role: 'Người báo cáo',
    },
    discoveredAt: b.createdAt,
    deadline: b.dueDate || '',
    createdAt: new Date(b.createdAt).toLocaleDateString('vi-VN'),
    updatedAt: b.updatedAt ? new Date(b.updatedAt).toLocaleDateString('vi-VN') : 'Mới tạo',
    attachments: [],
    comments: [],
  }
}

function mapBugComment(comment: BugCommentData): BugComment {
  return {
    id: String(comment.bugCommentId),
    authorName: comment.authorName,
    authorRole: comment.authorRole,
    authorAvatar: comment.authorAvatarCode,
    content: comment.content,
    createdAt: new Date(comment.createdAt).toLocaleString('vi-VN'),
  }
}

class BugService {
  private bugs: BugItem[] = []

  public async getBugs(
    filters: BugFilters & {
      assigneeId?: string
      page?: number
      pageSize?: number
    },
    projectId?: number,
  ): Promise<{
    items: BugItem[]
    total: number
    page: number
    pageSize: number
    stats: {
      totalOpen: number
      blockerCount: number
      majorCount: number
      mediumMinorCount: number
    }
  }> {
    if (projectId) {
      const queryParams = {
        keyword: filters.search,
        status: filters.status && filters.status !== 'all' ? mapStatusToBe(filters.status) : undefined,
        assigneeId: filters.assigneeId && /^[1-9]\d*$/.test(filters.assigneeId) ? Number(filters.assigneeId) : undefined,
        severity: filters.severity && filters.severity !== 'all' ? mapSeverityToBe(filters.severity) : undefined,
        page: filters.page || 1,
        pageSize: filters.pageSize || 7,
      }
      const res = await api.bugs.list(projectId, queryParams)
      if (filters.assigneeId === 'unassigned') {
        const rows = await allPages(page => api.bugs.list(projectId, { ...queryParams, page, pageSize: 100 }))
        const unassigned = rows.filter(row => row.assigneeId == null)
        res.data = { ...res.data, items: unassigned.slice(((filters.page || 1) - 1) * (filters.pageSize || 7), (filters.page || 1) * (filters.pageSize || 7)), total: unassigned.length }
      }
      const fetchedItems = res.data.items.map(mapBugDataToBugItem)
      this.bugs = fetchedItems

      const totalOpen = fetchedItems.filter((b) => b.status !== 'closed').length
      const blockerCount = fetchedItems.filter((b) => b.severity === 'blocker').length
      const majorCount = fetchedItems.filter((b) => b.severity === 'major').length
      const mediumMinorCount = fetchedItems.filter(
        (b) => b.severity === 'minor' || b.severity === 'trivial',
      ).length

      return {
        items: fetchedItems,
        total: res.data.total,
        page: res.data.page,
        pageSize: res.data.pageSize,
        stats: {
          totalOpen,
          blockerCount,
          majorCount,
          mediumMinorCount,
        },
      }
    }

    const page = filters.page || 1
    const pageSize = filters.pageSize || 7
    return {
      items: this.bugs.slice((page - 1) * pageSize, page * pageSize),
      total: this.bugs.length,
      page,
      pageSize,
      stats: {
        totalOpen: this.bugs.filter((b) => b.status !== 'closed').length,
        blockerCount: this.bugs.filter((b) => b.severity === 'blocker').length,
        majorCount: this.bugs.filter((b) => b.severity === 'major').length,
        mediumMinorCount: this.bugs.filter((b) => b.severity === 'minor' || b.severity === 'trivial').length,
      },
    }
  }

  public async getBugById(id: string): Promise<BugItem | null> {
    const numericId = parseInt(id.replace(/\D/g, ''), 10)
    if (numericId > 0) {
      try {
        const res = await api.bugs.get(numericId)
        const b = res.data.bug
        const item = mapBugDataToBugItem(b)
        if (res.data.task) {
          item.sprintName = res.data.task.sprintId ? `Sprint #${res.data.task.sprintId}` : 'Task chưa gắn Sprint'
          if (res.data.task.sprintId) {
            try { item.sprintName = (await api.sprints.get(res.data.task.sprintId)).data.sprintName } catch { /* Preserve the authoritative Sprint ID when its name cannot be loaded. */ }
          }
          item.relatedTaskTitle = res.data.task.title
          item.relatedTaskCode = `#TASK-${res.data.task.taskId}`
        }
        if (res.data.bugComments) {
          item.comments = res.data.bugComments.items.map(mapBugComment)
          item.commentsTotal = res.data.bugComments.total
        }
        if (res.data.taskAttachments) {
          item.attachments = res.data.taskAttachments.items.map((a) => ({
            id: String(a.attachmentId),
            name: a.fileName,
            size: `${(a.fileSize / 1024).toFixed(1)} KB`,
            type: a.fileName.endsWith('.png') || a.fileName.endsWith('.jpg') ? 'image' : 'doc',
            uploadedAt: new Date(a.uploadedAt).toLocaleString('vi-VN'),
          }))
        }
        if (res.data.bugAttachments) {
          item.attachments = res.data.bugAttachments.items.map(file => ({
            id: `bug-file-${file.bugAttachmentId}`,
            fileId: file.bugAttachmentId,
            canDelete: true,
            name: file.fileName,
            size: `${(file.fileSize / 1024).toFixed(1)} KB`,
            type: /\.(png|jpe?g)$/i.test(file.fileName) ? 'image' : 'doc',
            uploadedAt: new Date(file.uploadedAt).toLocaleString('vi-VN'),
            uploadedBy: String(file.uploadedBy),
            downloadUrl: file.downloadUrl,
          }))
        }
        return item
      } catch (err) {
        console.warn('⚠️ [BugService] Lỗi lấy chi tiết bug từ API:', err)
      }
    }
    const found = this.bugs.find((b) => b.id === id || b.code === id || b.code.replace('#', '') === id)
    return found ? { ...found } : null
  }

  public validateStatusTransition(_currentStatus: BugStatus, _targetStatus: BugStatus): StatusTransitionResult {
    return { allowed: true }
  }

  public async updateBugStatus(id: string, newStatus: BugStatus): Promise<BugItem> {
    const numericId = /^\d+$/.test(id) ? Number(id) : NaN
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw new Error('Bug chưa có ID thật.')
    try {
      const response = await api.bugs.changeStatus(numericId, { status: mapStatusToBe(newStatus) })
      const updated = mapBugDataToBugItem(response.data)
      this.bugs = this.bugs.map(item => item.id === id ? updated : item)
      return updated
    } catch (err: unknown) {
      const problem = err as { response?: { data?: { message?: string } } }
      throw new Error(problem.response?.data?.message || 'Không thể đổi trạng thái Bug. Vui lòng thử lại.')
    }
  }

  public async closeBug(id: string): Promise<BugItem> {
    return this.updateBugStatus(id, 'closed')
  }

  public async assignBug(id: string, assigneeId?: string): Promise<BugItem> {
    const numericId = /^\d+$/.test(id) ? Number(id) : NaN
    const numericAssigneeId = assigneeId ? (/^\d+$/.test(assigneeId) ? Number(assigneeId) : NaN) : null
    if (!Number.isSafeInteger(numericId) || numericId <= 0 || (numericAssigneeId !== null && (!Number.isSafeInteger(numericAssigneeId) || numericAssigneeId <= 0))) {
      throw new Error('Vui lòng chọn Bug và thành viên có ID thật.')
    }
    try {
      const saved = await api.bugs.assign(numericId, { assigneeId: numericAssigneeId })
      const updated = mapBugDataToBugItem(saved.data)
      this.bugs = this.bugs.map(bug => bug.id === id ? updated : bug)
      return updated
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } }
      throw new Error(errorObj.response?.data?.message || 'Không thể giao Bug')
    }
  }

  public async createBug(payload: CreateBugPayload, projectId?: number): Promise<BugItem> {
    const numericTaskId = payload.relatedTaskId && /^\d+$/.test(payload.relatedTaskId) ? Number(payload.relatedTaskId) : undefined
    if (numericTaskId !== undefined && (!Number.isSafeInteger(numericTaskId) || numericTaskId <= 0)) throw new Error('Task liên quan không hợp lệ.')
    if (!projectId || !Number.isSafeInteger(projectId) || projectId <= 0) throw new Error('Không xác định được project để tạo Bug.')

    try {
      const res = await api.bugs.createForProject(projectId, {
        ...(numericTaskId ? { taskId: numericTaskId } : {}),
        title: payload.title.trim(),
        description: payload.description.trim(),
        environment: payload.environment,
        dueDate: payload.dueDate || null,
        severity: mapSeverityToBe(payload.severity),
        priority: mapPriorityToBe(payload.priority),
      })

      const newItem = mapBugDataToBugItem(res.data)
      if (payload.assigneeId) {
        try {
          const assignedBug = await this.assignBug(newItem.id, payload.assigneeId)
          Object.assign(newItem, assignedBug)
        } catch (assignmentError) {
          const detail = assignmentError instanceof Error ? assignmentError.message : 'Không thể gán người xử lý.'
          throw new Error(`Bug đã được tạo nhưng chưa gán được người xử lý: ${detail}`)
        }
      }
      if (payload.attachments?.length) {
        const uploaded = await api.bugs.uploadAttachments(res.data.bugId, payload.attachments)
        newItem.attachments = uploaded.data.items.map(file => ({
          id: `bug-file-${file.bugAttachmentId}`, fileId: file.bugAttachmentId, canDelete: true,
          name: file.fileName, size: `${(file.fileSize / 1024).toFixed(1)} KB`,
          type: /\.(png|jpe?g)$/i.test(file.fileName) ? 'image' : 'doc', uploadedAt: new Date(file.uploadedAt).toLocaleString('vi-VN'),
          uploadedBy: String(file.uploadedBy), downloadUrl: file.downloadUrl,
        }))
      }
      this.bugs.unshift(newItem)
      return newItem
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } }
      throw new Error(errorObj.response?.data?.message || (err instanceof Error ? err.message : 'Lỗi khi tạo Bug mới'))
    }
  }

  public async updateBug(id: string, updates: UpdateBugPayload): Promise<BugItem> {
    const numericId = /^\d+$/.test(id) ? Number(id) : NaN
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw new Error('Bug chưa có ID thật.')
    const numericTaskId = updates.relatedTaskId && /^\d+$/.test(updates.relatedTaskId) ? Number(updates.relatedTaskId) : null
    if (updates.relatedTaskId && (numericTaskId === null || !Number.isSafeInteger(numericTaskId) || numericTaskId <= 0)) throw new Error('Task liên quan không hợp lệ.')
    try {
      const saved = await api.bugs.update(numericId, {
        taskId: numericTaskId,
        title: updates.title.trim(),
        description: updates.description.trim(),
        environment: updates.environment.trim() || null,
        dueDate: updates.dueDate || null,
        severity: mapSeverityToBe(updates.severity),
        priority: mapPriorityToBe(updates.priority),
      })
      const current = this.bugs.find(item => item.id === id)
      const updated = {
        ...current,
        ...mapBugDataToBugItem(saved.data),
        comments: current?.comments || [],
        attachments: current?.attachments || [],
      }
      this.bugs = this.bugs.map(item => item.id === id ? updated : item)
      return updated
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } }
      throw new Error(errorObj.response?.data?.message || 'Lỗi khi cập nhật Bug')
    }
  }

  public async updateBugPriority(id: string, priority: BugPriority): Promise<BugItem> {
    const numericId = /^\d+$/.test(id) ? Number(id) : NaN
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw new Error('Bug chưa có ID thật.')
    try {
      const saved = await api.bugs.changePriority(numericId, { priority: mapPriorityToBe(priority) })
      const current = this.bugs.find(item => item.id === id)
      const updated = {
        ...current,
        ...mapBugDataToBugItem(saved.data),
        comments: current?.comments || [],
        attachments: current?.attachments || [],
      }
      this.bugs = this.bugs.map(item => item.id === id ? updated : item)
      return updated
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { message?: string } } }
      throw new Error(errorObj.response?.data?.message || 'Không thể cập nhật mức độ ưu tiên BUG.')
    }
  }

  public async uploadAttachments(id: string, files: File[]): Promise<BugAttachment[]> {
    const bugId = /^\d+$/.test(id) ? Number(id) : NaN
    if (!Number.isSafeInteger(bugId) || bugId <= 0) throw new Error('Bug chưa có ID thật.')
    const saved = await api.bugs.uploadAttachments(bugId, files)
    return saved.data.items.map(file => ({
      id: `bug-file-${file.bugAttachmentId}`, fileId: file.bugAttachmentId, canDelete: true,
      name: file.fileName, size: `${(file.fileSize / 1024).toFixed(1)} KB`,
      type: /\.(png|jpe?g)$/i.test(file.fileName) ? 'image' : 'doc',
      uploadedAt: new Date(file.uploadedAt).toLocaleString('vi-VN'), uploadedBy: String(file.uploadedBy), downloadUrl: file.downloadUrl,
    }))
  }

  public async deleteAttachment(attachmentId: number): Promise<void> {
    await api.bugs.deleteAttachment(attachmentId)
  }

  public async downloadAttachment(attachmentId: number): Promise<Blob> {
    return api.bugs.downloadAttachment(attachmentId)
  }

  public async deleteBug(id: string): Promise<boolean> {
    const numericId = parseInt(id.replace(/\D/g, ''), 10)
    if (numericId > 0) {
      try {
        await api.bugs.delete(numericId)
      } catch (err: unknown) {
        const errorObj = err as { response?: { data?: { message?: string } } }
        throw new Error(errorObj.response?.data?.message || 'Lỗi khi xóa Bug')
      }
    }
    this.bugs = this.bugs.filter((b) => b.id !== id)
    return true
  }

  public async listBugComments(bugId: string, page: number): Promise<{ items: BugComment[]; total: number }> {
    const numericId = /^\d+$/.test(bugId) ? Number(bugId) : NaN
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw new Error('BUG chưa có ID thật.')
    const response = await api.bugs.listComments(numericId, page, 20)
    return { items: response.data.items.map(mapBugComment), total: response.data.total }
  }

  public async addComment(bugId: string, content: string): Promise<BugComment> {
    const numericId = /^\d+$/.test(bugId) ? Number(bugId) : NaN
    if (!Number.isSafeInteger(numericId) || numericId <= 0) throw new Error('BUG chưa có ID thật.')
    const response = await api.bugs.createComment(numericId, { content })
    return mapBugComment(response.data)
  }
}

export const bugService = new BugService()
