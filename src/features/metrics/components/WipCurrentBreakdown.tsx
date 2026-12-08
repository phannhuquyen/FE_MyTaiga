import type { WipTaskItem } from '../types'

interface WipCurrentBreakdownProps {
  total: number | null
  inProgress: number | null
  inReview: number | null
  limit: number
  tasks: WipTaskItem[]
  source?: 'api' | 'demo'
}

export function WipCurrentBreakdown({ total, inProgress, inReview, limit, tasks, source }: WipCurrentBreakdownProps) {
  const utilization = total === null || limit <= 0 ? null : Math.round((total / limit) * 100)
  const isOverLimit = total !== null && total > limit

  return (
    <section aria-labelledby="wip-current-heading" className="space-y-4 rounded-xl border border-neutral-200 bg-whiteboard p-4 dark:border-neutral-700 dark:bg-neutral-800">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 id="wip-current-heading" className="text-base font-bold text-neutral-900 dark:text-neutral-100">Chi tiết WIP hiện tại</h3>
          <p className="mt-0.5 text-xs text-neutral-500">Số thẻ đang làm và chờ kiểm duyệt trong phạm vi đã chọn.</p>
        </div>
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300">
          {source === 'api' ? 'Dữ liệu BE' : 'Dữ liệu minh họa'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Tổng WIP</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900 dark:text-neutral-100">{total ?? '—'} <span className="text-xs font-medium text-neutral-500">thẻ</span></p>
        </div>
        <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Đang làm</p>
          <p className="mt-1 text-2xl font-bold text-primary-700 dark:text-primary-300">{inProgress ?? '—'} <span className="text-xs font-medium text-neutral-500">thẻ</span></p>
        </div>
        <div className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Chờ kiểm duyệt</p>
          <p className="mt-1 text-2xl font-bold text-warning-700 dark:text-warning-300">{inReview ?? '—'} <span className="text-xs font-medium text-neutral-500">thẻ</span></p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-neutral-700 dark:text-neutral-300">Mức sử dụng ngưỡng WIP cài trên FE</span>
          <span className={isOverLimit ? 'font-bold text-danger-600' : 'font-semibold text-neutral-600 dark:text-neutral-300'}>
            {total === null ? 'Chưa có dữ liệu' : `${total}/${limit} thẻ${utilization !== null ? ` · ${utilization}%` : ''}${isOverLimit ? ' · Vượt ngưỡng' : ''}`}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-700" role="progressbar" aria-label="Mức sử dụng ngưỡng WIP" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(utilization ?? 0, 100)}>
          <div className={`h-full rounded-full transition-all ${isOverLimit ? 'bg-danger-500' : 'bg-primary-600'}`} style={{ width: `${Math.min(utilization ?? 0, 100)}%` }} />
        </div>
        <p className="text-[11px] text-neutral-500">Ngưỡng này là cấu hình riêng ở FE, hiện chưa đồng bộ với giới hạn WIP theo cột của BE.</p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-neutral-800 dark:text-neutral-200">Thẻ đang nằm trong WIP</h4>
          <span className="text-xs text-neutral-500">{tasks.length} thẻ</span>
        </div>
        {tasks.length ? (
          <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 dark:divide-neutral-700 dark:border-neutral-700">
            {tasks.map(task => (
              <li key={task.id} className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-neutral-800 dark:text-neutral-200"><span className="mr-2 font-mono text-primary-700 dark:text-primary-300">{task.code}</span>{task.title}</p>
                  <p className="mt-1 text-[11px] text-neutral-500">Người xử lý: {task.assigneeName}{task.startedAt ? ` · Bắt đầu ${new Date(task.startedAt).toLocaleString('vi-VN')}` : ' · Chưa có thời điểm bắt đầu'}</p>
                </div>
                <span className={`w-fit shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${task.status === 'IN_REVIEW' ? 'bg-warning-50 text-warning-700 dark:bg-warning-900/30 dark:text-warning-300' : 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'}`}>
                  {task.status === 'IN_REVIEW' ? 'Chờ kiểm duyệt' : 'Đang làm'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-neutral-300 px-3 py-4 text-center text-xs text-neutral-500 dark:border-neutral-700">
            {source === 'api' ? 'Không có thẻ WIP trong phạm vi đã chọn hoặc API danh sách Task chưa trả dữ liệu.' : 'Danh sách thẻ WIP chưa được cung cấp trong dữ liệu minh họa.'}
          </p>
        )}
      </div>
    </section>
  )
}
