import { useState } from 'react'
import type { Sprint } from '../types'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'

interface DeleteSprintModalProps {
  isOpen: boolean
  onClose: () => void
  sprint: Sprint
  onConfirm: () => Promise<void>
}

export function DeleteSprintModal({
  isOpen,
  onClose,
  sprint,
  onConfirm,
}: DeleteSprintModalProps) {
  const [confirmed, setConfirmed] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    if (!confirmed) return
    setIsDeleting(true)
    try {
      await onConfirm()
      onClose()
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Xác nhận xóa Sprint"
      maxWidth="md"
    >
      <div className="space-y-4">
        <p className="text-xs text-neutral-600 dark:text-neutral-300 -mt-2">
          Hành động này không thể hoàn tác
        </p>
        {/* Warning banner */}
        <div className="flex gap-3 rounded-xl border border-danger-200 bg-danger-50 p-4 dark:border-danger-900/50 dark:bg-danger-900/30">
          <div className="text-danger-600 dark:text-danger-400 shrink-0 mt-0.5">
            <Icon name="alert-triangle" size={20} />
          </div>
          <div className="text-xs text-danger-800 dark:text-danger-300 space-y-1">
            <p className="font-semibold text-sm">
              Bạn đang chuẩn bị xóa <span className="font-bold underline">{sprint.name}</span>
            </p>
            <p>
              Hãy kiểm tra kỹ các hạng mục công việc bên dưới trước khi xác nhận thao tác xóa.
            </p>
          </div>
        </div>

        {/* Safety Impact Explanation */}
        <div className="space-y-2.5 rounded-lg border border-neutral-200 bg-neutral-50/60 p-3.5 text-xs text-neutral-600 dark:border-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-300">
          <div className="flex items-start gap-2">
            <span className="text-success-600 dark:text-success-400 font-bold shrink-0">✓</span>
            <div>
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                Dữ liệu PBI an toàn:
              </span>{' '}
              Tất cả {sprint.totalItemsCount} User Stories & Nhiệm vụ ({sprint.totalSP} SP) trong Sprint này sẽ được tự động hoàn trả về Product Backlog với trạng thái ban đầu, không bị mất dữ liệu.
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-warning-700 dark:text-warning-400 font-bold shrink-0">!</span>
            <div>
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                Lịch sử burndown & velocity:
              </span>{' '}
              Các chỉ số vận hành và chuỗi dữ liệu Burndown gắn liền với Sprint này sẽ bị xóa khỏi báo cáo chung của dự án.
            </div>
          </div>
        </div>

        {/* Confirmation Checkbox */}
        <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 rounded border-neutral-200 text-danger-600 focus:ring-danger-500"
          />
          <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
            Tôi hiểu rằng các nhiệm vụ sẽ được chuyển về Backlog và dữ liệu báo cáo Sprint sẽ bị xóa vĩnh viễn.
          </span>
        </label>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-700">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isDeleting}>
            Hủy bỏ
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={!confirmed || isDeleting}
            onClick={handleDelete}
            leftIcon={<Icon name="trash" size={16} />}
          >
            {isDeleting ? 'Đang xóa...' : 'Xác nhận Xóa Sprint'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
