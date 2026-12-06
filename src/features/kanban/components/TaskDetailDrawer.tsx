import { DropdownSelect } from '@/components/ui'
import { Avatar } from '@/components/ui/Avatar'
import { useState, useEffect, useRef } from 'react'
import type { KanbanTask, KanbanColumnId, KanbanPriority, KanbanAttachment, KanbanComment } from '../types'
import { Button, Icon } from '@/components/ui'
import { api } from '@/services/api'
import { parseBackendId } from '@/lib/utils'
import { useParams } from 'react-router-dom'

export interface TaskDetailDrawerProps {
  isOpen: boolean
  onClose: () => void
  task: KanbanTask | null
  onUpdate: (id: string, payload: Partial<KanbanTask>) => Promise<void>
  onDeleteRequest: (task: KanbanTask) => void
  onToggleSubtask: (taskId: string, subtaskId: string) => Promise<void>
  onAddSubtask: (taskId: string, title: string) => Promise<void>
  onAddComment: (taskId: string, content: string) => Promise<void>
}

interface DrawerInnerProps {
  task: KanbanTask
  onClose: () => void
  onUpdate: (id: string, payload: Partial<KanbanTask>) => Promise<void>
  onDeleteRequest: (task: KanbanTask) => void
  onToggleSubtask: (taskId: string, subtaskId: string) => Promise<void>
  onAddSubtask: (taskId: string, title: string) => Promise<void>
  onAddComment: (taskId: string, content: string) => Promise<void>
}

function DrawerInner({
  task,
  onClose,
  onUpdate,
  onDeleteRequest,
  onToggleSubtask,
  onAddSubtask,
  onAddComment,
}: DrawerInnerProps) {
  const { projectId } = useParams()
  const [sprint, setSprint] = useState<{ id: number; name: string } | null>(null)
  useEffect(() => {
    if (!task.sprintId) return
    let cancelled = false
    api.sprints.get(task.sprintId).then(response => {
      if (!cancelled) setSprint({ id: response.data.sprintId, name: response.data.sprintName })
    }).catch(() => { if (!cancelled) setSprint(null) })
    return () => { cancelled = true }
  }, [task.sprintId])
  const [members, setMembers] = useState<{ userId: number; fullName: string; projectRole: string; avatar?: string | null }[]>([])
  useEffect(() => {
    let cancelled = false
    if (projectId) api.projectMembers.list(Number(projectId), { pageSize: 100 }).then(res => { if (!cancelled) setMembers(res.data.items) }).catch(() => {})
    return () => { cancelled = true }
  }, [projectId])
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description || '')
  const [isEditingDesc, setIsEditingDesc] = useState(false)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [newComment, setNewComment] = useState('')
  const [isSubmittingComment, setIsSubmittingComment] = useState(false)

  // Real API Attachments & Comments state
  const [comments, setComments] = useState<KanbanComment[]>(task.comments || [])
  const [attachments, setAttachments] = useState<KanbanAttachment[]>(task.attachments || [])
  const [isUploading, setIsUploading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const numericTaskId = parseBackendId(task.id)

  const runTaskAction = async (action: () => Promise<void>) => {
    setActionError(null)
    try {
      await action()
      return true
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể lưu thay đổi. Vui lòng thử lại.')
      return false
    }
  }

  // Tải Comments và Attachments từ API nếu có TaskId số
  useEffect(() => {
    let isMounted = true
    if (numericTaskId > 0) {
      // Load comments
      api.comments.listByTask(numericTaskId)
        .then((res) => {
          if (!isMounted) return
          const apiComments: KanbanComment[] = (res.data.items || []).map((c) => ({
            id: String(c.commentId),
            authorName: c.authorName || `Thành viên #${c.userId}`,
            authorRole: c.authorRole || 'Chưa có thông tin vai trò',
            authorAvatarUrl: c.authorAvatarUrl,
            authorAvatar: c.authorAvatarCode || `U${c.userId}`,
            timestamp: new Date(c.createdAt).toLocaleString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
            }),
            content: c.content,
          }))
          if (apiComments.length > 0) {
            setComments(apiComments)
          }
        })
        .catch((err) => console.warn('⚠️ Lỗi tải comments từ API:', err))

      // Load attachments
      api.attachments.listByTask(numericTaskId)
        .then((res) => {
          if (!isMounted) return
          const apiAtts: KanbanAttachment[] = (res.data.items || []).map((a) => ({
            id: String(a.attachmentId),
            name: a.originalFileName || a.fileName,
            size: a.fileSize > 1024 * 1024
              ? `${(a.fileSize / (1024 * 1024)).toFixed(1)} MB`
              : `${Math.round(a.fileSize / 1024)} KB`,
            uploadedBy: a.uploadedByName || `Thành viên #${a.uploadedBy}`,
          }))
          if (apiAtts.length > 0) {
            setAttachments(apiAtts)
          }
        })
        .catch((err) => console.warn('⚠️ Lỗi tải attachments từ API:', err))
    }
    return () => {
      isMounted = false
    }
  }, [numericTaskId])

  const handleSaveTitle = async () => {
    if (title.trim() && title !== task.title) {
      if (!await runTaskAction(() => onUpdate(task.id, { title: title.trim() }))) return
    }
    setIsEditingTitle(false)
  }

  const handleSaveDesc = async () => {
    if (description !== task.description) {
      if (!await runTaskAction(() => onUpdate(task.id, { description }))) return
    }
    setIsEditingDesc(false)
  }

  const handleStatusChange = async (colId: KanbanColumnId) => {
    await runTaskAction(() => onUpdate(task.id, { columnId: colId }))
  }

  const handlePriorityChange = async (p: KanbanPriority) => {
    await runTaskAction(() => onUpdate(task.id, { priority: p }))
  }

  const handleAssigneeChange = async (id: string) => {
    const member = members.find(item => String(item.userId) === id)
    await runTaskAction(() => onUpdate(task.id, { assignee: { id: member?.userId, name: member?.fullName || 'Chưa giao', avatarCode: member?.fullName.slice(0, 2) || '—', avatarUrl: member?.avatar, role: member?.projectRole } }))
  }

  const handleAddSubtaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSubtaskTitle.trim()) return
    if (!await runTaskAction(() => onAddSubtask(task.id, newSubtaskTitle.trim()))) return
    setNewSubtaskTitle('')
  }

  const handleAddCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return
    setIsSubmittingComment(true)
    try {
      if (numericTaskId > 0) {
        const res = await api.comments.createForTask(numericTaskId, { content: newComment.trim() })
        const c = res.data
        setComments((prev) => [
          ...prev,
          {
            id: String(c.commentId),
            authorName: 'Tôi',
            authorRole: 'Thành viên',
            authorAvatar: 'ME',
            timestamp: 'Vừa xong',
            content: c.content,
          },
        ])
      } else {
        await onAddComment(task.id, newComment.trim())
        setComments((prev) => [
          ...prev,
          {
            id: `cm-${Date.now()}`,
            authorName: 'Tôi',
            authorRole: 'Thành viên',
            authorAvatar: 'ME',
            timestamp: 'Vừa xong',
            content: newComment.trim(),
          },
        ])
      }
      setNewComment('')
    } catch {
      setActionError('Không thể gửi bình luận. Vui lòng thử lại.')
    } finally {
      setIsSubmittingComment(false)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    const numId = parseBackendId(commentId)
    if (numId > 0) {
      try {
        await api.comments.delete(numId)
      } catch {
        alert('Không thể xóa bình luận. Vui lòng thử lại.')
        return
      }
    }
    setComments((prev) => prev.filter((c) => c.id !== commentId))
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    setIsUploading(true)
    try {
      if (numericTaskId > 0) {
        const res = await api.attachments.uploadForTask(numericTaskId, files)
        const uploaded: KanbanAttachment[] = (res.data.items || []).map((a) => ({
          id: String(a.attachmentId),
          name: a.fileName,
          size: a.fileSize > 1024 * 1024
            ? `${(a.fileSize / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.round(a.fileSize / 1024)} KB`,
          uploadedBy: 'Tôi',
        }))
        setAttachments((prev) => [...prev, ...uploaded])
      } else {
        // Mock fallback
        const mockNew: KanbanAttachment[] = files.map((f, i) => ({
          id: `att-${Date.now()}-${i}`,
          name: f.name,
          size: `${Math.round(f.size / 1024)} KB`,
          uploadedBy: 'Tôi',
        }))
        setAttachments((prev) => [...prev, ...mockNew])
      }
    } catch (err) {
      console.error('⚠️ Lỗi tải file lên:', err)
      alert('Không thể tải tệp lên. Vui lòng thử lại.')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDownloadAttachment = async (att: KanbanAttachment) => {
    const numId = parseBackendId(att.id)
    if (numId > 0) {
      try {
        const blob = await api.attachments.downloadBlob(numId)
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = att.name
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } catch (err) {
        console.error('⚠️ Lỗi tải file:', err)
        alert('Không thể tải xuống tệp.')
      }
    } else {
      alert(`Đang tải tệp mô phỏng: ${att.name}`)
    }
  }

  const handlePreviewAttachment = async (att: KanbanAttachment) => {
    const numId = parseBackendId(att.id)
    if (numId > 0) {
      try {
        const metadata = await api.attachments.get(numId)
        if (metadata.data.url?.startsWith('https://res.cloudinary.com/')) {
          window.open(metadata.data.previewUrl || metadata.data.url, '_blank', 'noopener,noreferrer')
        } else {
          const blob = await api.attachments.previewBlob(numId)
          const url = window.URL.createObjectURL(blob)
          window.open(url, '_blank')
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
        }
      } catch (err) {
        console.error('⚠️ Lỗi xem trước file:', err)
        alert('Không thể xem trước tệp này.')
      }
    } else {
      alert(`Xem trước tệp mô phỏng: ${att.name}`)
    }
  }

  const handleDeleteAttachment = async (attId: string) => {
    const numId = parseBackendId(attId)
    if (numId > 0) {
      try {
        await api.attachments.delete(numId)
      } catch {
        alert('Không thể xóa tệp đính kèm. Vui lòng thử lại.')
        return
      }
    }
    setAttachments((prev) => prev.filter((a) => a.id !== attId))
  }

  const subtasks = task.subtasks || []
  const completedSubtasks = subtasks.filter((s) => s.completed).length
  const subtasksPercent = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0

  return (
    <>
      {actionError && <p role="alert" className="fixed top-4 right-4 z-60 p-3 bg-danger-50 text-danger-700">{actionError}</p>}
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-neutral-900/40 z-40 transition-opacity backdrop-blur-2xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Container (S9-02 & Html -> Body-5) */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl bg-whiteboard shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out border-l border-neutral-200">
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 bg-neutral-50/50">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <span className="font-semibold text-neutral-800">
              {task.pbiCode || 'PBI-142'}
            </span>
            <span>/</span>
            <span className="font-mono font-bold text-primary-700 bg-primary-50 px-2 py-0.5 rounded">
              #{task.code}
            </span>
            <span className="text-[11px] bg-neutral-200 text-neutral-700 px-1.5 py-0.5 rounded">
              Task
            </span>
          </div>

          <div className="flex items-center gap-1 text-neutral-500">
            <button
              type="button"
              onClick={() => onDeleteRequest(task)}
              className="p-1.5 text-neutral-400 hover:text-danger-600 rounded hover:bg-neutral-100 transition-colors cursor-pointer"
              title="Xóa tác vụ"
            >
              <Icon name="trash" size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded hover:bg-neutral-100 transition-colors cursor-pointer"
              title="Đóng ngăn chi tiết"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        {/* Drawer Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Category tag & Last update info */}
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span className="px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded font-medium">
              {task.tags?.[0] || 'Kỹ thuật hạ tầng'}
            </span>
            <span>{task.updatedAt || 'Cập nhật 42 phút trước'}</span>
          </div>

          {/* Task Title (Inline Edit S9-03) */}
          <div>
            {isEditingTitle ? (
              <div className="space-y-2">
                <input
                  type="text"
                  aria-label="Tiêu đề tác vụ" value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleSaveTitle}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveTitle()}
                  autoFocus
                  className="w-full text-lg font-bold py-1 px-2 border border-primary-500 rounded focus:outline-none focus:ring-2 focus:ring-primary-500/20 text-neutral-900"
                />
                <div className="flex items-center gap-2 text-xs">
                  <Button size="sm" variant="primary" onClick={handleSaveTitle}>
                    Lưu
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setIsEditingTitle(false)}>
                    Hủy
                  </Button>
                </div>
              </div>
            ) : (
              <div className="group flex items-start gap-2">
                <h2
                  onClick={() => setIsEditingTitle(true)}
                  className="text-lg font-bold text-neutral-900 cursor-pointer hover:text-primary-700 transition-colors flex-1"
                >
                  #{task.code}: {task.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  className="text-neutral-400 opacity-0 group-hover:opacity-100 hover:text-neutral-700 p-1 rounded"
                  title="Sửa tiêu đề"
                >
                  <Icon name="edit" size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Primary Properties Box (S9-02) */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-neutral-50 rounded-xl border border-neutral-200 text-xs">
            {/* Status Selector */}
            <div className="space-y-1">
              <span className="text-neutral-500 font-medium">Trạng thái</span>
              <div className="relative">
                <DropdownSelect
                  value={task.columnId}
                  onChange={(e) => handleStatusChange(e.target.value as KanbanColumnId)}
                  className="w-full py-1.5 px-2 bg-whiteboard border border-neutral-300 rounded font-semibold text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500 appearance-none pr-7 cursor-pointer"
                >
                  <option value="todo">● Cần làm</option>
                  <option value="in_progress">● Đang làm</option>
                  <option value="review">● Đang kiểm tra</option>
                  <option value="done">● Hoàn thành</option>
                </DropdownSelect>
                <Icon
                  name="chevron-down"
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
              </div>
            </div>

            {/* Assignee Selector */}
            <div className="space-y-1">
              <span className="text-neutral-500 font-medium">Người thực hiện</span>
              <div className="relative">
                <DropdownSelect
                  aria-label="Người thực hiện tác vụ"
                  value={task.assignee.id || ''}
                  onChange={(e) => handleAssigneeChange(e.target.value)}
                  className="w-full py-1.5 px-2 bg-whiteboard border border-neutral-300 rounded font-semibold text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500 appearance-none pr-7 cursor-pointer"
                >
                  <option value="">Chưa giao</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.fullName} ({m.projectRole})
                    </option>
                  ))}
                </DropdownSelect>
                <Icon
                  name="chevron-down"
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
              </div>
            </div>

            {/* Priority Selector */}
            <div className="space-y-1">
              <span className="text-neutral-500 font-medium">Độ ưu tiên</span>
              <div className="relative">
                <DropdownSelect
                  value={task.priority}
                  onChange={(e) => handlePriorityChange(e.target.value as KanbanPriority)}
                  className="w-full py-1.5 px-2 bg-whiteboard border border-neutral-300 rounded font-semibold text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500 appearance-none pr-7 cursor-pointer"
                >
                  <option value="urgent">🔴 Khẩn cấp (P0)</option>
                  <option value="high">🟠 Cao (P1)</option>
                  <option value="medium">🔵 Vừa (P2)</option>
                  <option value="low">⚪ Thấp (P3)</option>
                </DropdownSelect>
                <Icon
                  name="chevron-down"
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
              </div>
            </div>

            {/* Deadline & Days Remaining */}
            <div className="space-y-1">
              <span className="text-neutral-500 font-medium">Hạn định</span>
              <div className="flex items-center gap-1.5 font-semibold text-neutral-800 pt-1">
                <Icon name="calendar" size={14} className="text-neutral-400" />
                <span>{task.deadline || 'Chưa có hạn'}</span>
                {task.daysRemainingText && (
                  <span className="text-[10px] bg-danger-50 text-danger-700 px-1.5 py-0.5 rounded font-medium">
                    {task.daysRemainingText}
                  </span>
                )}
              </div>
            </div>

            {/* Associated Epic */}
            <div className="space-y-1">
              <span className="text-neutral-500 font-medium">Epic</span>
              <div className="flex items-center gap-1.5 font-semibold text-primary-700">
                <span className="w-2 h-2 rounded-full bg-primary-500" />
                <span>{task.epicName || 'IAM & Gateway Flow'}</span>
              </div>
            </div>

            {/* Associated Sprint & Story Points */}
            <div className="space-y-1">
              <span className="text-neutral-500 font-medium">Sprint liên kết</span>
              <div className="flex items-center gap-2 font-semibold text-neutral-800">
                <span>{task.sprintId ? sprint?.id === task.sprintId ? sprint.name : `Sprint #${task.sprintId}` : 'Chưa gán Sprint'}</span>
                <span className="text-[11px] bg-neutral-200 text-neutral-700 px-1.5 py-0.2 rounded font-bold">
                  {task.storyPoints || 3} SP
                </span>
              </div>
            </div>
          </div>

          {/* Description Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
              <span>MÔ TẢ CÔNG VIỆC</span>
              {!isEditingDesc && (
                <button
                  type="button"
                  onClick={() => setIsEditingDesc(true)}
                  className="text-primary-600 hover:text-primary-700 flex items-center gap-1 cursor-pointer"
                >
                  <Icon name="edit" size={12} />
                  <span>Sửa</span>
                </button>
              )}
            </div>

            {isEditingDesc ? (
              <div className="space-y-2">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="w-full text-xs p-3 border border-neutral-300 rounded focus:outline-none focus:ring-1 focus:ring-primary-500 text-neutral-800 leading-relaxed"
                  placeholder="Nhập mô tả chi tiết cho tác vụ..."
                />
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="primary" onClick={handleSaveDesc}>
                    Lưu mô tả
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setIsEditingDesc(false)}>
                    Hủy
                  </Button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => setIsEditingDesc(true)}
                className="text-xs text-neutral-700 bg-neutral-50/70 p-3 rounded-lg border border-neutral-200/80 cursor-pointer hover:bg-neutral-50 transition-colors leading-relaxed"
              >
                {task.description ? (
                  <p className="whitespace-pre-line">{task.description}</p>
                ) : (
                  <span className="text-neutral-400 italic">Chưa có mô tả chi tiết. Nhấp vào đây để thêm...</span>
                )}
              </div>
            )}
          </div>

          {/* Subtask Checklist Section (S9-04) */}
          <div className="space-y-3 p-4 bg-neutral-50 rounded-xl border border-neutral-200">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Icon name="check-circle" size={16} className="text-primary-600" />
                <span className="font-bold text-neutral-800">Danh sách kiểm tra (Checklist)</span>
                <span className="text-neutral-500 text-[11px]">
                  {completedSubtasks}/{subtasks.length} hoàn tất ({subtasksPercent}%)
                </span>
              </div>
            </div>

            {/* Checklist progress bar */}
            <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-primary-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${subtasksPercent}%` }}
              />
            </div>

            {/* Subtask list */}
            <div className="space-y-1.5 pt-1">
              {subtasks.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between p-2 rounded hover:bg-whiteboard transition-colors text-xs"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={st.completed}
                      onChange={() => runTaskAction(() => onToggleSubtask(task.id, st.id))}
                      className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                    />
                    <span
                      className={`${
                        st.completed ? 'line-through text-neutral-400 font-normal' : 'text-neutral-800 font-medium'
                      }`}
                    >
                      {st.title}
                    </span>
                  </label>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                      st.completed
                        ? 'bg-success-50 text-success-700'
                        : st.statusLabel === 'Đang làm'
                        ? 'bg-warning-50 text-warning-700'
                        : 'bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {st.completed ? 'Xong' : st.statusLabel || 'Chờ'}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Add Subtask Form */}
            <form onSubmit={handleAddSubtaskSubmit} className="flex gap-2 pt-1">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                placeholder="+ Thêm nhiệm vụ con..."
                className="flex-1 text-xs py-1.5 px-3 bg-whiteboard border border-neutral-300 rounded focus:outline-none focus:ring-1 focus:ring-primary-500 text-neutral-800 placeholder:text-neutral-400"
              />
              <Button size="sm" type="submit" variant="secondary" disabled={!newSubtaskTitle.trim()}>
                Thêm
              </Button>
            </form>
          </div>

          {/* Attachments Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-700">
              <div className="flex items-center gap-1.5">
                <Icon name="paperclip" size={14} />
                <span>TỆP ĐÍNH KÈM ({attachments.length})</span>
              </div>
              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  multiple
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="text-[11px] text-primary-600 cursor-pointer hover:underline disabled:opacity-50"
                >
                  {isUploading ? 'Đang tải lên...' : '+ Tải tệp lên'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {attachments.length === 0 ? (
                <div className="text-[11px] text-neutral-400 italic py-2">
                  Chưa có tệp đính kèm nào. Nhấp vào "+ Tải tệp lên" để thêm.
                </div>
              ) : (
                attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between p-2.5 bg-neutral-50 rounded-lg border border-neutral-200 text-xs hover:bg-neutral-100/60 transition-colors"
                  >
                    <div
                      className="flex items-center gap-2 truncate cursor-pointer flex-1"
                      onClick={() => handlePreviewAttachment(att)}
                      title="Nhấp để xem trước"
                    >
                      <Icon name="paperclip" size={16} className="text-primary-600 shrink-0" />
                      <span className="font-semibold text-neutral-800 truncate hover:text-primary-700">{att.name}</span>
                      <span className="text-neutral-400 text-[11px]">({att.size})</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(att)}
                        className="p-1 text-neutral-400 hover:text-primary-600 rounded transition-colors cursor-pointer"
                        title="Tải xuống tệp"
                      >
                        <Icon name="download" size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAttachment(att.id)}
                        className="p-1 text-neutral-400 hover:text-danger-600 rounded transition-colors cursor-pointer"
                        title="Xóa tệp đính kèm"
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Comments & Discussion Section */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-700 border-b border-neutral-200 pb-2">
              <div className="flex items-center gap-1.5">
                <Icon name="kanban" size={14} />
                <span>TRAO ĐỔI & THẢO LUẬN ({comments.length})</span>
              </div>
            </div>

            {/* Comments list */}
            <div className="space-y-3">
              {comments.length === 0 ? (
                <div className="text-[11px] text-neutral-400 italic py-1">
                  Chưa có bình luận nào. Hãy bắt đầu cuộc thảo luận đầu tiên!
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex gap-2.5 text-xs group">
                    <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                      <Avatar src={c.authorAvatarUrl} name={c.authorName} fallback={c.authorAvatar} />
                    </div>
                    <div className="flex-1 space-y-1 bg-neutral-50 p-2.5 rounded-lg border border-neutral-200 relative">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-neutral-900">{c.authorName}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-neutral-400">{c.timestamp}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            className="text-neutral-400 hover:text-danger-600 opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
                            title="Xóa bình luận"
                          >
                            <Icon name="trash" size={12} />
                          </button>
                        </div>
                      </div>
                      <p className="text-neutral-700 leading-relaxed">{c.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Add comment box */}
            <form onSubmit={handleAddCommentSubmit} className="space-y-2 pt-2">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                rows={2}
                placeholder="Nhập bình luận... Gõ @ để nhắc tên đồng nghiệp..."
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500 text-neutral-800 placeholder:text-neutral-400 leading-relaxed"
              />
              <div className="flex justify-between items-center">
                <div className="flex gap-1.5 text-[10px] text-neutral-400">
                  <span className="cursor-pointer hover:text-neutral-700">@Tuấn Anh</span>
                  <span>•</span>
                  <span className="cursor-pointer hover:text-neutral-700">@Minh Quân</span>
                </div>
                <Button
                  size="sm"
                  type="submit"
                  variant="primary"
                  disabled={!newComment.trim() || isSubmittingComment}
                  leftIcon={<Icon name="send" size={12} />}
                >
                  {isSubmittingComment ? 'Đang gửi...' : 'Gửi bình luận'}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Drawer Bottom Bar */}
        <div className="px-6 py-3.5 border-t border-neutral-200 bg-neutral-50/80 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <Icon name="check" size={14} className="text-success-600" />
            <span>Tự động sao lưu bản nháp</span>
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={onClose}>
              Đóng
            </Button>
            <Button size="sm" variant="primary" onClick={onClose}>
              Lưu thay đổi
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

export function TaskDetailDrawer(props: TaskDetailDrawerProps) {
  if (!props.isOpen || !props.task) return null
  return <DrawerInner key={props.task.id} {...props} task={props.task} />
}
