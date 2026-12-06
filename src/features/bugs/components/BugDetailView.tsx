import { DropdownSelect } from '@/components/ui'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui'
import type { BugItem, BugPriority, BugSeverity, BugStatus, UpdateBugPayload } from '../types'
import { bugService } from '../services/bugService'
import { AssigneePickerPopover } from './AssigneePickerPopover'
import { DeleteBugModal } from './DeleteBugModal'
import { ProfileToast } from '@/features/profile/components/ProfileToast'
import { EditBugModal } from './EditBugModal'

interface BugDetailViewProps {
  bug: BugItem
  onBack: () => void
  onBugUpdated: (updated: BugItem) => void
  onBugDeleted: (id: string) => void
}

export function BugDetailView({
  bug: initialBug,
  onBack,
  onBugUpdated,
  onBugDeleted,
}: BugDetailViewProps) {
  const [bug, setBug] = useState<BugItem>(initialBug)
  const [isAssigneePopoverOpen, setIsAssigneePopoverOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false)
  const [attachmentError, setAttachmentError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Status transition state
  const [statusError, setStatusError] = useState<string | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [attributeError, setAttributeError] = useState<string | null>(null)
  const [isUpdatingAttributes, setIsUpdatingAttributes] = useState(false)
  const [openBugAttribute, setOpenBugAttribute] = useState<'severity' | 'priority' | null>(null)
  const bugAttributeMenuRef = useRef<HTMLDivElement>(null)

  // Comment input
  const [newComment, setNewComment] = useState('')
  const [isSendingComment, setIsSendingComment] = useState(false)
  const [isLoadingMoreComments, setIsLoadingMoreComments] = useState(false)
  const [commentError, setCommentError] = useState<string | null>(null)

  useEffect(() => {
    if (!openBugAttribute) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!bugAttributeMenuRef.current?.contains(event.target as Node)) setOpenBugAttribute(null)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenBugAttribute(null)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [openBugAttribute])

  const handleStepTransition = async (targetStatus: BugStatus) => {
    if (isUpdatingStatus || targetStatus === bug.status) return
    setIsUpdatingStatus(true)
    setStatusError(null)
    try {
      const saved = await bugService.updateBugStatus(bug.id, targetStatus)
      // A status response contains no task discussion/attachment collections.
      const updated = { ...bug, status: saved.status, updatedAt: saved.updatedAt }
      setBug(updated)
      setStatusError(null)
      onBugUpdated(updated)
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Không thể đổi trạng thái Bug.')
    } finally { setIsUpdatingStatus(false) }
  }

  const handleConfirmDelete = async () => {
    await bugService.deleteBug(bug.id)
    onBugDeleted(bug.id)
    onBack()
  }

  const handleAssigneeChange = async (assigneeId?: string) => {
    const updated = await bugService.assignBug(bug.id, assigneeId)
    setBug(updated)
    onBugUpdated(updated)
  }

  const handleEdit = async (payload: UpdateBugPayload) => {
    const updated = await bugService.updateBug(bug.id, payload)
    const merged = { ...bug, ...updated, comments: bug.comments, attachments: bug.attachments }
    setBug(merged)
    onBugUpdated(merged)
  }

  const handleSeverityPriorityChange = async (changes: { severity?: BugSeverity; priority?: BugPriority }) => {
    if (isUpdatingAttributes) return
    setIsUpdatingAttributes(true)
    setAttributeError(null)
    try {
      const updated = changes.priority && !changes.severity
        ? await bugService.updateBugPriority(bug.id, changes.priority)
        : await bugService.updateBug(bug.id, {
            title: bug.title,
            description: bug.description,
            relatedTaskId: bug.relatedTaskId,
            environment: bug.environment === 'Chưa có thông tin môi trường' ? '' : bug.environment,
            dueDate: bug.dueDate || '',
            severity: changes.severity ?? bug.severity,
            priority: changes.priority ?? bug.priority,
          })
      const merged = { ...bug, ...updated, comments: bug.comments, attachments: bug.attachments }
      setBug(merged)
      onBugUpdated(merged)
    } catch (err) {
      setAttributeError(err instanceof Error ? err.message : 'Không thể cập nhật mức độ BUG.')
    } finally {
      setIsUpdatingAttributes(false)
    }
  }

  const handleUploadAttachments = async (files: File[]) => {
    if (!files.length) return
    setIsUploadingAttachments(true)
    setAttachmentError(null)
    try {
      const uploaded = await bugService.uploadAttachments(bug.id, files)
      const updated = { ...bug, attachments: [...uploaded, ...bug.attachments] }
      setBug(updated)
      onBugUpdated(updated)
    } catch (err) {
      setAttachmentError(err instanceof Error ? err.message : 'Không tải được tệp lên BUG.')
    } finally {
      setIsUploadingAttachments(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDeleteAttachment = async (attachmentId?: number) => {
    if (!attachmentId) return
    setAttachmentError(null)
    try {
      await bugService.deleteAttachment(attachmentId)
      const updated = { ...bug, attachments: bug.attachments.filter(file => file.fileId !== attachmentId) }
      setBug(updated)
      onBugUpdated(updated)
    } catch (err) {
      setAttachmentError(err instanceof Error ? err.message : 'Không xóa được tệp đính kèm.')
    }
  }

  const handleDownloadAttachment = async (attachmentId?: number, fileName?: string) => {
    if (!attachmentId) return
    try {
      const blob = await bugService.downloadAttachment(attachmentId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName || 'bug-attachment'
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setAttachmentError(err instanceof Error ? err.message : 'Không tải được tệp đính kèm.')
    }
  }

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return
    try {
      setIsSendingComment(true)
      setCommentError(null)
      const comment = await bugService.addComment(bug.id, newComment.trim())
      const updated = { ...bug, comments: [comment, ...bug.comments], commentsTotal: (bug.commentsTotal ?? bug.comments.length) + 1 }
      setBug(updated)
      setNewComment('')
      onBugUpdated(updated)
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Không gửi được bình luận cho BUG.')
    } finally {
      setIsSendingComment(false)
    }
  }

  const handleLoadMoreComments = async () => {
    if (isLoadingMoreComments) return
    setIsLoadingMoreComments(true)
    setCommentError(null)
    try {
      const nextPage = Math.floor(bug.comments.length / 20) + 1
      const result = await bugService.listBugComments(bug.id, nextPage)
      const knownIds = new Set(bug.comments.map(comment => comment.id))
      const updated = {
        ...bug,
        comments: [...bug.comments, ...result.items.filter(comment => !knownIds.has(comment.id))],
        commentsTotal: result.total,
      }
      setBug(updated)
      onBugUpdated(updated)
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Không tải thêm được bình luận.')
    } finally {
      setIsLoadingMoreComments(false)
    }
  }

  const getSeverityBadge = () => {
    switch (bug.severity) {
      case 'blocker':
        return {
          label: 'Chặn (Blocker)',
          classes: 'bg-danger-50 text-danger-700 border-danger-200 dark:bg-danger-950 dark:text-danger-400',
        }
      case 'major':
        return {
          label: 'Nặng (Major)',
          classes: 'bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-900 dark:text-warning-400',
        }
      case 'minor':
        return {
          label: 'Vừa (Minor)',
          classes: 'bg-primary-50 text-primary-700 border-primary-200 dark:bg-primary-900 dark:text-primary-400',
        }
      default:
        return {
          label: 'Nhẹ (Trivial)',
          classes: 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400',
        }
    }
  }

  const getStatusBadge = () => {
    switch (bug.status) {
      case 'new':
        return {
          label: 'Mới (New)',
          dotClass: 'bg-success-500',
          badgeClass: 'bg-success-50 text-success-700 border-success-200',
        }
      case 'in_progress':
        return {
          label: 'Đang xử lý',
          dotClass: 'bg-warning-500',
          badgeClass: 'bg-warning-50 text-warning-700 border-warning-200',
        }
      case 'resolved':
        return {
          label: 'Đã sửa (Resolved)',
          dotClass: 'bg-primary-500',
          badgeClass: 'bg-primary-50 text-primary-700 border-primary-200',
        }
      case 'closed':
        return {
          label: 'Đã đóng',
          dotClass: 'bg-neutral-400',
          badgeClass: 'bg-neutral-100 text-neutral-600 border-neutral-300',
        }
    }
  }

  const sev = getSeverityBadge()
  const st = getStatusBadge()

  return (
    <div className="space-y-5 pb-16">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline font-medium"
          >
            <Icon name="arrow-left" size={14} />
            <span>Danh sách Lỗi & Bugs</span>
          </button>
          <span>/</span>
          <span>{bug.sprintName || (bug.relatedTaskId ? 'Chưa tải thông tin Sprint' : 'Không gắn Task')}</span>
          <span>/</span>
          <span className="font-semibold text-neutral-800 dark:text-neutral-200">{bug.code}</span>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setIsEditModalOpen(true)} className="px-3 py-1.5 rounded-lg bg-primary-600 text-whiteboard text-xs font-semibold hover:bg-primary-700 flex items-center gap-1.5">
            <Icon name="edit" size={14} /><span>Chỉnh sửa BUG</span>
          </button>
          <button
            type="button"
            onClick={() => alert(`Đã sao chép liên kết ${bug.code}`)}
            className="px-3 py-1.5 bg-whiteboard dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-lg text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors flex items-center gap-1.5"
          >
            <Icon name="copy" size={14} />
            <span>Chia sẻ</span>
          </button>
          <button
            type="button"
            className="px-3 py-1.5 bg-whiteboard dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-lg text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors flex items-center gap-1.5"
          >
            <Icon name="eye" size={14} />
            <span>Theo dõi (4)</span>
          </button>
        </div>
      </div>

      <ProfileToast isVisible={Boolean(statusError)} variant="error" message="Không thể đổi trạng thái Bug" description={statusError || ''} onClose={() => setStatusError(null)} />
      <ProfileToast isVisible={Boolean(attributeError)} variant="error" message="Không thể cập nhật BUG" description={attributeError || ''} onClose={() => setAttributeError(null)} />

      {/* Main 2-Column Content Layout (S11-03) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2/3): Content, Steps, Environment, Attachments, Comments */}
        <div className="lg:col-span-2 space-y-5">
          {/* Title Header Card */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-5 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-danger-50 text-danger-700 border border-danger-200 dark:bg-danger-950 dark:text-danger-300">
                {bug.code}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${st.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
                {st.label}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${sev.classes}`}
              >
                {sev.label}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 leading-snug">
              {bug.title}
            </h1>

            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <div className="w-5 h-5 rounded-full bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 font-bold flex items-center justify-center text-[10px]">
                {bug.reporter.avatar || 'TA'}
              </div>
              <span>
                Tạo bởi <strong className="text-neutral-800 dark:text-neutral-200">{bug.reporter.name}</strong> ({bug.reporter.role})
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Icon name="clock" size={13} />
                {bug.createdAt}
              </span>
            </div>
          </div>

          {/* Steps to Reproduce Card */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-700">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Icon name="file-text" size={17} className="text-primary-600" />
                Các bước thực hiện
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="text-xs font-medium text-neutral-500 hover:text-primary-600 flex items-center gap-1"
              >
                <Icon name="edit" size={14} />
                Sửa
              </button>
            </div>

            <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">{bug.description}</p>

            {/* Expected vs Actual Side-by-Side Cards */}
            {/* <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-3.5 rounded-xl border border-success-200 dark:border-success-800/60 bg-success-50/50 dark:bg-success-900/20 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-success-800 dark:text-success-300 mb-1.5">
                  <Icon name="check-circle" size={15} />
                  Kết quả mong đợi
                </div>
                <p className="text-success-900/90 dark:text-success-200/90 leading-relaxed text-[11px]">
                  {bug.expectedResult || 'Chưa có dữ liệu kết quả mong đợi.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-danger-200 dark:border-danger-800/60 bg-danger-50/50 dark:bg-danger-950/20 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-danger-800 dark:text-danger-300 mb-1.5">
                  <Icon name="alert-circle" size={15} />
                  Kết quả thực tế
                </div>
                <p className="text-danger-900/90 dark:text-danger-200/90 leading-relaxed text-[11px]">
                  {bug.actualResult || 'Chưa có dữ liệu kết quả thực tế.'}
                </p>
              </div>
            </div> */}

            {/* Stacktrace if available */}
            {bug.stackTrace && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-neutral-400 font-mono">
                  <span>STACKTRACE LOG FILE (CRITICAL)</span>
                  <span>vnpay-service-prod-789c64</span>
                </div>
                <div className="bg-neutral-900 text-neutral-200 p-3.5 rounded-xl font-mono text-[11px] overflow-x-auto leading-relaxed border border-neutral-800">
                  {bug.stackTrace}
                </div>
              </div>
            )}
          </div>

          {/* Environment Section */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Icon name="sliders" size={17} className="text-primary-600" />
                Môi trường ghi nhận
              </h3>
              <span className="text-[11px] px-2 py-0.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 rounded font-medium">
                Hạ tầng CI/CD
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-700/60 text-xs">
                <span className="text-neutral-400 block text-[11px] mb-0.5">Môi trường</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {bug.infrastructure?.environment || bug.environment}
                </span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-700/60 text-xs">
                <span className="text-neutral-400 block text-[11px] mb-0.5">Cụm máy chủ</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {bug.infrastructure?.cluster || 'Chưa có dữ liệu'}
                </span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-700/60 text-xs">
                <span className="text-neutral-400 block text-[11px] mb-0.5">Pub/Sub Cache</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {bug.infrastructure?.cache || 'Chưa có dữ liệu'}
                </span>
              </div>
            </div>
          </div>

          {/* Attachments Section */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Icon name="paperclip" size={17} className="text-primary-600" />
                Tệp đính kèm ({bug.attachments.length})
              </h3>
              <input ref={fileInputRef} type="file" multiple accept=".pdf,.txt,.png,.jpg,.jpeg,.zip,.docx,.xlsx,.pptx" className="sr-only" onChange={event => void handleUploadAttachments(Array.from(event.target.files || []))} />
              <button type="button" disabled={isUploadingAttachments} onClick={() => fileInputRef.current?.click()} className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 disabled:opacity-60">
                <Icon name="plus" size={14} />
                {isUploadingAttachments ? 'Đang tải...' : 'Thêm tệp'}
              </button>
            </div>
            {attachmentError && <p role="alert" className="text-xs text-error-700">{attachmentError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {bug.attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-800/60 text-xs"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <div className="w-8 h-8 rounded-lg bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-300 shrink-0">
                      <Icon name={att.type === 'image' ? 'camera' : 'file-text'} size={16} />
                    </div>
                    <div className="truncate">
                      <div className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
                        {att.name}
                      </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">
                        {att.size} • {att.uploadedAt}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDownloadAttachment(att.fileId, att.name)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-md hover:bg-neutral-200 dark:hover:bg-neutral-700 shrink-0"
                    title="Tải xuống"
                  >
                    <Icon name="download" size={15} />
                  </button>
                  {att.canDelete && <button type="button" onClick={() => void handleDeleteAttachment(att.fileId)} className="p-1.5 text-neutral-400 hover:text-error-600 rounded-md hover:bg-error-50 dark:hover:bg-error-950/30 shrink-0" title="Xóa tệp"><Icon name="trash" size={15} /></button>}
                </div>
              ))}
            </div>
          </div>

          {/* Comments & Discussion */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-700">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Icon name="message-square" size={17} className="text-primary-600" />
                Bình luận BUG ({bug.commentsTotal ?? bug.comments.length})
              </h3>
              <span className="text-xs text-neutral-400">Sắp xếp: Mới nhất</span>
            </div>
            {commentError && <p role="alert" className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-xs text-error-700 dark:border-error-900 dark:bg-error-950/40 dark:text-error-200">{commentError}</p>}

            {/* Comments List */}
            <div className="space-y-3">
              {bug.comments.length === 0 && <p className="py-4 text-center text-xs text-neutral-500">Chưa có bình luận cho BUG này.</p>}
              {bug.comments.map((comment) => (
                <div
                  key={comment.id}
                  className="p-3.5 bg-neutral-50/70 dark:bg-neutral-900/60 rounded-xl border border-neutral-200/80 dark:border-neutral-700/60 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary-100 dark:bg-primary-900 text-primary-800 dark:text-primary-200 font-bold flex items-center justify-center text-[10px]">
                        {comment.authorAvatar || 'US'}
                      </div>
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                        {comment.authorName}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 rounded font-medium">
                        {comment.authorRole}
                      </span>
                    </div>
                    <span className="text-[11px] text-neutral-400">{comment.createdAt}</span>
                  </div>
                  <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed pl-8">
                    {comment.content}
                  </p>
                </div>
              ))}
            </div>
            {bug.comments.length < (bug.commentsTotal ?? bug.comments.length) && (
              <button type="button" onClick={() => void handleLoadMoreComments()} disabled={isLoadingMoreComments} className="w-full py-2 text-xs font-semibold text-primary-600 hover:underline disabled:opacity-60">
                {isLoadingMoreComments ? 'Đang tải bình luận...' : `Tải thêm bình luận (${bug.commentsTotal! - bug.comments.length})`}
              </button>
            )}

            {/* Comment Box */}
            <form onSubmit={handleSendComment} className="pt-2">
              <div className="border border-neutral-300 dark:border-neutral-700 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary-500 bg-whiteboard dark:bg-neutral-900">
                <textarea
                  rows={3}
                  maxLength={5000}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Viết phản hồi hoặc bình luận giải pháp..."
                  className="w-full p-3 text-xs text-neutral-800 dark:text-neutral-200 bg-transparent border-none focus:outline-none resize-none leading-relaxed"
                />
                <div className="flex items-center justify-between px-3 py-2 bg-neutral-50 dark:bg-neutral-800/80 border-t border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-center gap-1.5 text-neutral-500">
                    <button type="button" className="p-1 hover:text-neutral-800 dark:hover:text-neutral-200 font-bold text-xs">
                      B
                    </button>
                    <button type="button" className="p-1 hover:text-neutral-800 dark:hover:text-neutral-200 font-mono text-xs">
                      &lt;&gt;
                    </button>
                    <button type="button" className="p-1 hover:text-neutral-800 dark:hover:text-neutral-200">
                      <Icon name="paperclip" size={14} />
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={!newComment.trim() || isSendingComment}
                    className="px-4 py-1.5 text-xs font-semibold text-whiteboard bg-primary-600 hover:bg-primary-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    <Icon name="send" size={13} />
                    <span>{isSendingComment ? 'Đang gửi...' : 'Gửi phản hồi'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column (1/3): Properties, Workflow Transition, Actions */}
        <div className="space-y-5">
          {/* Status */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-4 shadow-2xs">
            <label htmlFor="bug-detail-status" className="mb-2 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Trạng thái BUG</label>
            <div className="relative">
              <DropdownSelect
                id="bug-detail-status"
                aria-label="Trạng thái Bug"
                disabled={isUpdatingStatus}
                value={bug.status}
                onChange={(event) => void handleStepTransition(event.target.value as BugStatus)}
                className="w-full appearance-none rounded-lg border border-neutral-300 bg-whiteboard px-3 py-2 pr-9 text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 disabled:opacity-60"
              >
                <option value="new">Mới (New)</option>
                <option value="in_progress">Đang xử lý (In Progress)</option>
                <option value="resolved">Đã sửa (Resolved)</option>
                <option value="closed">Đóng (Closed)</option>
              </DropdownSelect>
              <Icon name="chevron-down" size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            </div>
          </div>
          {/* Properties Card (S11-03) */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-4 shadow-2xs space-y-3.5 text-xs">
            <h3 className="font-bold text-neutral-900 dark:text-neutral-100 pb-2 border-b border-neutral-100 dark:border-neutral-700">
              Thuộc tính Bug
            </h3>

            {/* Assignee */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <span className="text-neutral-400 text-[11px]">Người xử lý (Assignee)</span>
                <button
                  type="button"
                  onClick={() => setIsAssigneePopoverOpen(!isAssigneePopoverOpen)}
                  className="text-primary-600 dark:text-primary-400 font-semibold hover:underline text-[11px]"
                >
                  Thay đổi
                </button>
              </div>

              {bug.assignee ? (
                <div className="flex items-center gap-2 p-2 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-700">
                  <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-800 font-bold flex items-center justify-center text-[10px]">
                    {bug.assignee.avatar || 'MQ'}
                  </div>
                  <div>
                    <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {bug.assignee.name}
                    </div>
                    <div className="text-[10px] text-neutral-400">{bug.assignee.role}</div>
                  </div>
                </div>
              ) : (
                <div className="p-2 bg-neutral-50 dark:bg-neutral-900 rounded-lg border border-dashed border-neutral-300 text-neutral-400 text-center italic">
                  Chưa gán người xử lý
                </div>
              )}

              {isAssigneePopoverOpen && (
                <AssigneePickerPopover
                  currentAssignee={bug.assignee}
                  onSelect={handleAssigneeChange}
                  onClose={() => setIsAssigneePopoverOpen(false)}
                  onDeleteRequest={() => setIsDeleteModalOpen(true)}
                />
              )}
            </div>

            {/* Severity & Priority */}
            <div ref={bugAttributeMenuRef} className="space-y-2 pt-1 border-t border-neutral-100 dark:border-neutral-700/60">
              <div className="flex items-center justify-between">
                <span className="text-neutral-400 text-[11px]">Mức độ nghiêm trọng</span>
                <div className="relative">
                  <button type="button" aria-label="Thay đổi mức độ nghiêm trọng" aria-haspopup="listbox" aria-expanded={openBugAttribute === 'severity'} disabled={isUpdatingAttributes} onClick={() => setOpenBugAttribute(current => current === 'severity' ? null : 'severity')} className="max-w-[160px] truncate bg-transparent p-0 text-right text-xs font-semibold text-neutral-800 hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-primary-500 dark:text-neutral-200 disabled:opacity-60">
                    {sev.label}
                  </button>
                  {openBugAttribute === 'severity' && <div role="listbox" aria-label="Chọn mức độ nghiêm trọng" className="absolute right-0 top-full z-20 mt-1 min-w-44 overflow-hidden rounded-lg border border-neutral-200 bg-whiteboard py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900">
                    {([{ value: 'blocker', label: 'Chặn (Blocker)' }, { value: 'major', label: 'Nặng (Major)' }, { value: 'minor', label: 'Vừa (Minor)' }, { value: 'trivial', label: 'Nhẹ (Trivial)' }] as const).map(option => <button key={option.value} type="button" role="option" aria-selected={bug.severity === option.value} onClick={() => { setOpenBugAttribute(null); void handleSeverityPriorityChange({ severity: option.value }) }} className={`block w-full px-3 py-2 text-left text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 ${bug.severity === option.value ? 'bg-primary-50 text-primary-800 dark:bg-neutral-800 dark:text-primary-300' : 'text-neutral-700 dark:text-neutral-200'}`}>{option.label}</button>)}
                  </div>}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-neutral-400 text-[11px]">Mức độ ưu tiên</span>
                <div className="relative">
                  <button type="button" aria-label="Thay đổi mức độ ưu tiên" aria-haspopup="listbox" aria-expanded={openBugAttribute === 'priority'} disabled={isUpdatingAttributes} onClick={() => setOpenBugAttribute(current => current === 'priority' ? null : 'priority')} className="max-w-[160px] truncate bg-transparent p-0 text-right text-xs font-semibold text-neutral-800 hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-primary-500 dark:text-neutral-200 disabled:opacity-60">
                    {({ p1: 'Khẩn cấp (P1)', p2: 'Cao (P2)', p3: 'Trung bình', p4: 'Thấp (P4)' })[bug.priority]}
                  </button>
                  {openBugAttribute === 'priority' && <div role="listbox" aria-label="Chọn mức độ ưu tiên" className="absolute right-0 top-full z-20 mt-1 min-w-44 overflow-hidden rounded-lg border border-neutral-200 bg-whiteboard py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900">
                    {([{ value: 'p1', label: 'Khẩn cấp (P1)' }, { value: 'p2', label: 'Cao (P2)' }, { value: 'p3', label: 'Trung bình' }, { value: 'p4', label: 'Thấp (P4)' }] as const).map(option => <button key={option.value} type="button" role="option" aria-selected={bug.priority === option.value} onClick={() => { setOpenBugAttribute(null); void handleSeverityPriorityChange({ priority: option.value }) }} className={`block w-full px-3 py-2 text-left text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800 ${bug.priority === option.value ? 'bg-primary-50 text-primary-800 dark:bg-neutral-800 dark:text-primary-300' : 'text-neutral-700 dark:text-neutral-200'}`}>{option.label}</button>)}
                  </div>}
                </div>
              </div>
              {isUpdatingAttributes && <span role="status" className="text-[11px] text-neutral-500">Đang lưu thay đổi…</span>}
            </div>

            {/* Relations */}
            <div className="space-y-2 pt-1 border-t border-neutral-100 dark:border-neutral-700/60">
              <div>
                <span className="text-neutral-400 text-[11px] block mb-0.5">Task liên quan</span>
                {bug.relatedTaskId ? (
                  <span className="font-semibold text-primary-600 dark:text-primary-400 flex items-center gap-1">
                    <Icon name="kanban" size={13} />
                    <span>{bug.relatedTaskCode}: {bug.relatedTaskTitle}</span>
                  </span>
                ) : <span className="text-neutral-500 dark:text-neutral-400">Không gắn Task</span>}
              </div>

              <div>
                <span className="text-neutral-400 text-[11px] block mb-0.5">Sprint liên kết</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200 flex items-center gap-1">
                  <Icon name="sprint" size={13} className="text-neutral-400" />
                  {bug.sprintName || (bug.relatedTaskId ? 'Chưa có thông tin Sprint' : 'Không áp dụng khi BUG chưa gắn Task')}
                </span>
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-700/60">
              <div>
                <span className="text-neutral-400 text-[11px] block">Ngày phát hiện</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">{bug.createdAt}</span>
              </div>
              <div>
                <span className="text-neutral-400 text-[11px] block">Hạn chót xử lý</span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">{bug.dueDate || 'Chưa đặt hạn'}</span>
              </div>
            </div>
          </div>

          {/* Quick Actions Card */}
          <div className="bg-whiteboard dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-4 shadow-2xs space-y-2 text-xs">
            <h3 className="font-bold text-neutral-900 dark:text-neutral-100 pb-2 border-b border-neutral-100 dark:border-neutral-700">
              Thao tác xử lý
            </h3>

            <button
              type="button"
              onClick={() => void handleStepTransition('closed')}
              className="w-full py-2 px-3 border border-success-300 dark:border-success-800 text-success-700 dark:text-success-400 bg-success-50/50 dark:bg-success-900/30 hover:bg-success-100 dark:hover:bg-success-900/50 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1.5"
            >
              <Icon name="check" size={15} />
              <span>Đóng BUG</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="w-full py-2 px-3 border border-danger-200 dark:border-danger-800 text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-950/40 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5"
            >
              <Icon name="trash" size={15} />
              <span>Xóa Bug</span>
            </button>
          </div>

          {/* SLA tip info */}
          <div className="p-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700/80 rounded-xl text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed flex items-start gap-2">
            <Icon name="info" size={14} className="text-primary-600 shrink-0 mt-0.5" />
            <span>
              Mọi thay đổi trên thẻ này sẽ được đồng bộ hóa tức thì tới toàn bộ thành viên trong{' '}
              {bug.sprintName || 'Chưa có thông tin Sprint'} qua engine ScrumBan Flow.
            </span>
          </div>
        </div>
      </div>

      {/* Modals */}
      <DeleteBugModal
        isOpen={isDeleteModalOpen}
        bug={bug}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
      />
      <EditBugModal isOpen={isEditModalOpen} bug={bug} onClose={() => setIsEditModalOpen(false)} onSubmit={handleEdit} />
    </div>
  )
}
