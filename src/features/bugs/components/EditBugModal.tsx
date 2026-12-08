import { DropdownSelect } from '@/components/ui'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Modal, Icon } from '@/components/ui'
import { api } from '@/services/api'
import type { BugItem, BugPriority, BugSeverity, UpdateBugPayload } from '../types'

interface EditBugModalProps {
  isOpen: boolean
  bug: BugItem
  onClose: () => void
  onSubmit: (payload: UpdateBugPayload) => Promise<void>
}

const fieldClass = 'w-full rounded-lg border border-neutral-300 bg-whiteboard px-3 py-2 text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200'

export function EditBugModal({ isOpen, bug, onClose, onSubmit }: EditBugModalProps) {
  const { projectId } = useParams()
  const [tasks, setTasks] = useState<Array<{ taskId: number; taskCode?: string; projectNumber?: number; title: string }>>([])
  const [title, setTitle] = useState(bug.title)
  const [description, setDescription] = useState(bug.description)
  const [taskId, setTaskId] = useState(bug.relatedTaskId || '')
  const [environment, setEnvironment] = useState(bug.environment === 'Chưa có thông tin môi trường' ? '' : bug.environment)
  const [dueDate, setDueDate] = useState(bug.dueDate || '')
  const [severity, setSeverity] = useState<BugSeverity>(bug.severity)
  const [priority, setPriority] = useState<BugPriority>(bug.priority)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setTitle(bug.title)
    setDescription(bug.description)
    setTaskId(bug.relatedTaskId || '')
    setEnvironment(bug.environment === 'Chưa có thông tin môi trường' ? '' : bug.environment)
    setDueDate(bug.dueDate || '')
    setSeverity(bug.severity)
    setPriority(bug.priority)
    setError(null)
    if (projectId) api.tasks.list(Number(projectId), { page: 1, pageSize: 100 }).then(result => setTasks(result.data.items)).catch(() => setError('Không thể tải danh sách Task của project.'))
  }, [isOpen, bug, projectId])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !description.trim()) { setError('Tiêu đề và mô tả không được để trống.'); return }
    if (taskId && !tasks.some(task => String(task.taskId) === taskId)) { setError('Task phải thuộc project hiện tại.'); return }
    setIsSaving(true)
    setError(null)
    try {
      await onSubmit({ title: title.trim(), description: description.trim(), relatedTaskId: taskId || undefined, environment, dueDate, severity, priority })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể cập nhật BUG.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Cập nhật ${bug.code}`} maxWidth="xl">
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-error-200 bg-error-50 p-3 text-sm text-error-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 sm:col-span-2">Tiêu đề *
            <input className={fieldClass} value={title} onChange={event => setTitle(event.target.value)} maxLength={255} required />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 sm:col-span-2">Các bước thực hiện *
            <textarea className={fieldClass} rows={6} value={description} onChange={event => setDescription(event.target.value)} maxLength={10000} required />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">Task liên quan
            <DropdownSelect className={fieldClass} value={taskId} onChange={event => setTaskId(event.target.value)}>
              <option value="">Không gắn Task</option>
              {tasks.map(task => <option key={task.taskId} value={task.taskId}>{task.taskCode || `TASK-${task.projectNumber ?? task.taskId}`}: {task.title}</option>)}
            </DropdownSelect>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">Hạn xử lý
            <input className={fieldClass} type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">Môi trường
            <input className={fieldClass} value={environment} onChange={event => setEnvironment(event.target.value)} maxLength={500} />
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">Mức độ nghiêm trọng
            <DropdownSelect className={fieldClass} value={severity} onChange={event => setSeverity(event.target.value as BugSeverity)}>
              <option value="blocker">Chặn (Blocker)</option><option value="major">Nặng (Major)</option><option value="minor">Vừa (Minor)</option><option value="trivial">Nhẹ (Trivial)</option>
            </DropdownSelect>
          </label>
          <label className="space-y-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">Ưu tiên
            <DropdownSelect className={fieldClass} value={priority} onChange={event => setPriority(event.target.value as BugPriority)}>
              <option value="p1">Khẩn cấp (P1)</option><option value="p2">Cao (P2)</option><option value="p3">Trung bình (P3)</option><option value="p4">Thấp (P4)</option>
            </DropdownSelect>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-neutral-200 pt-4 dark:border-neutral-700">
          <button type="button" onClick={onClose} disabled={isSaving} className="rounded-lg px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800">Hủy</button>
          <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-whiteboard disabled:opacity-60">
            <Icon name="check" size={15} />{isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
