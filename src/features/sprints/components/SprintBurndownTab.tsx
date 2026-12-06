import { useState, useEffect } from 'react'
import { chartColors } from '@/lib/chartColors'
import { api } from '@/services/api'
import { allPages } from '@/lib/allPages'
import { projectService } from '@/features/projects/services/projectService'
import type { Sprint, BurndownDataPoint } from '../types'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'

interface SprintBurndownTabProps {
  sprint: Sprint
}

export function SprintBurndownTab({ sprint }: SprintBurndownTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'burndown' | 'throughput'>('burndown')
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null)

  const [history, setHistory] = useState<{ id: string; points: BurndownDataPoint[]; note: string } | null>(null)
  useEffect(() => {
    if (sprint.burndownPoints || !/^[1-9]\d*$/.test(sprint.id)) return
    let cancelled = false
    api.sprints.burndown(Number(sprint.id)).then(response => {
      if (!cancelled) setHistory({ id: sprint.id, note: response.data.note, points: response.data.points.map((point, index) => ({
        dayLabel: `Ngày ${index + 1} (${point.date})`, dateStr: point.date,
        idealRemaining: point.idealRemaining, actualRemaining: point.actualRemaining ?? undefined,
        isToday: point.date.slice(0, 10) === new Date().toISOString().slice(0, 10),
      })) })
    }).catch(() => { if (!cancelled) setHistory({ id: sprint.id, points: [], note: 'Không thể tải Burndown từ máy chủ.' }) })
    return () => { cancelled = true }
  }, [sprint.id, sprint.burndownPoints])
  const [comparison, setComparison] = useState<{ items: { id: number; name: string; done: number; total: number }[]; error?: string } | null>(null)
  useEffect(() => {
    if (activeSubTab !== 'throughput') return
    const projectId = projectService.getActiveProjectId()
    if (!projectId) return
    let cancelled = false
    allPages(page => api.sprints.list({ projectId, page, pageSize: 100 })).then(rows => Promise.all(rows.map(async row => {
      const progress = await api.sprints.progress(row.sprintId)
      return { id: row.sprintId, name: row.sprintName, done: progress.data.completedStoryPoints, total: progress.data.totalStoryPoints }
    }))).then(items => { if (!cancelled) setComparison({ items }) })
      .catch(() => { if (!cancelled) setComparison({ items: [], error: 'Không thể tải so sánh Sprint.' }) })
    return () => { cancelled = true }
  }, [activeSubTab, sprint.id])
  const currentHistory = history?.id === sprint.id ? history : null
  const burndown = sprint.burndownPoints || currentHistory?.points || []
  const maxSP = Math.max(1, sprint.totalSP, ...burndown.map(point => Math.max(point.idealRemaining, point.actualRemaining ?? 0)))

  // SVG Chart dimensions
  const chartWidth = 720
  const chartHeight = 240
  const paddingX = 40
  const paddingY = 30
  const graphWidth = chartWidth - paddingX * 2
  const graphHeight = chartHeight - paddingY * 2

  // Coordinates helper
  const getX = (index: number) => {
    const totalPoints = Math.max(burndown.length - 1, 1)
    return paddingX + (index / totalPoints) * graphWidth
  }

  const getY = (sp: number) => {
    return paddingY + (1 - Math.min(Math.max(sp, 0), maxSP) / maxSP) * graphHeight
  }

  // Ideal line path
  const idealPath = burndown.length > 0
    ? burndown.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(pt.idealRemaining)}`).join(' ')
    : ''

  // Actual line path (only for points with actualRemaining defined)
  const actualPoints = burndown.filter((pt) => pt.actualRemaining !== undefined)
  const actualPath = actualPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(pt.actualRemaining!)}`)
    .join(' ')

  const incompleteItems = sprint.items.filter((item) => item.status !== 'done')
  const incompleteSP = incompleteItems.reduce((acc, item) => acc + item.storyPoints, 0)

  return (
    <div className="space-y-6">
      {/* Sub-view switcher & High-level KPIs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-700">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('burndown')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeSubTab === 'burndown'
                ? 'bg-primary-600 text-whiteboard shadow-xs'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            <Icon name="metrics" size={14} />
            Biểu đồ Burndown
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('throughput')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeSubTab === 'throughput'
                ? 'bg-primary-600 text-whiteboard shadow-xs'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            <Icon name="dashboard" size={14} />
            Throughput & Vận tốc
          </button>
        </div>

        {/* Quick KPI badges */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800">
            <span className="text-neutral-600 dark:text-neutral-300">Tổng điểm:</span>
            <span className="font-bold text-neutral-900 dark:text-neutral-100">{sprint.totalSP} SP</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-50 text-success-700 dark:bg-success-900/40 dark:text-success-400">
            <span>Đã đốt:</span>
            <span className="font-bold">{sprint.completedSP} SP ({sprint.progressPercent}%)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-warning-50 text-warning-700 dark:bg-warning-900/40 dark:text-warning-400">
            <span>Còn lại:</span>
            <span className="font-bold">{incompleteSP} SP</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-info-50 text-info-700 dark:bg-info-900/40 dark:text-info-400">
            <span>Thời gian:</span>
            <span className="font-bold">{sprint.endDate}</span>
          </div>
        </div>
      </div>

      {activeSubTab === 'burndown' ? (
        <>
          {(sprint.burndownNote || currentHistory?.note) && <p role="status" className="text-xs text-neutral-500">{sprint.burndownNote || currentHistory?.note}</p>}
          {/* Main SVG Burndown Chart Container */}
          <div className="rounded-xl border border-neutral-200 bg-whiteboard p-5 shadow-xs dark:border-neutral-700 dark:bg-neutral-800">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Biểu đồ tiêu hao năng lực (Burndown Chart)
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">
                  Theo dõi số Story Points còn lại theo từng ngày thực tế so với đường chuẩn lý thuyết.
                </p>
              </div>

              {/* Chart Legend */}
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-4 h-0.5 border-t-2 border-dashed border-neutral-400" />
                  <span className="text-neutral-600 dark:text-neutral-300">Đường lý tưởng</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-primary-600" />
                  <span className="font-semibold text-primary-700 dark:text-primary-400">Thực tế</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-3 bg-warning-500 rounded-2xs" />
                  <span className="text-warning-700 dark:text-warning-400">Hôm nay (UTC)</span>
                </div>
              </div>
            </div>

            {/* SVG Visual */}
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="w-full h-64 overflow-visible"
                >
                  {/* Grid Lines */}
                  {[0, 1, 2, 3, 4].map(value => value * maxSP / 4).map((gridSp) => (
                    <g key={gridSp}>
                      <line
                        x1={paddingX}
                        y1={getY(gridSp)}
                        x2={chartWidth - paddingX}
                        y2={getY(gridSp)}
                        stroke="currentColor"
                        strokeOpacity="0.08"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={paddingX - 8}
                        y={getY(gridSp) + 4}
                        textAnchor="end"
                        className="text-[10px] fill-neutral-400 font-medium"
                      >
                        {gridSp}
                      </text>
                    </g>
                  ))}

                  {/* Ideal Line (Dashed) */}
                  <path
                    d={idealPath}
                    fill="none"
                    stroke={chartColors.neutral}
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />

                  {/* Today Marker Vertical Bar */}
                  {burndown.findIndex((p) => p.isToday) !== -1 && (
                    <g>
                      <line
                        x1={getX(burndown.findIndex((p) => p.isToday))}
                        y1={paddingY}
                        x2={getX(burndown.findIndex((p) => p.isToday))}
                        y2={chartHeight - paddingY}
                        stroke={chartColors.warning}
                        strokeWidth="1.5"
                        strokeDasharray="2 2"
                      />
                    </g>
                  )}

                  {/* Actual Burndown Path (Solid Brand) */}
                  <path
                    d={actualPath}
                    fill="none"
                    stroke={chartColors.primary}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Actual Data Points */}
                  {actualPoints.map((pt, i) => {
                    const cx = getX(i)
                    const cy = getY(pt.actualRemaining!)
                    const isHovered = hoveredPoint === i

                    return (
                      <g
                        key={pt.dayLabel}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPoint(i)}
                        onMouseLeave={() => setHoveredPoint(null)}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={pt.isToday ? 6 : isHovered ? 5 : 3.5}
                          className={`${
                            pt.isToday
                              ? 'fill-warning-500 stroke-whiteboard dark:stroke-neutral-800'
                              : 'fill-primary-600 stroke-whiteboard dark:stroke-neutral-800'
                          }`}
                          strokeWidth="2"
                        />

                        {/* Special Callout for Today */}
                        {pt.isToday && (
                          <g transform={`translate(${cx}, ${cy - 28})`}>
                            <rect
                              x="-42"
                              y="-10"
                              width="84"
                              height="20"
                              rx="5"
                              className="fill-warning-500 drop-shadow-xs"
                            />
                            <text
                              x="0"
                              y="4"
                              textAnchor="middle"
                              className="text-[10px] font-bold fill-whiteboard"
                            >
                              Hôm nay: Còn {pt.actualRemaining}
                            </text>
                          </g>
                        )}

                        {/* Interactive Tooltip on hover */}
                        {isHovered && !pt.isToday && (
                          <g transform={`translate(${cx}, ${cy - 26})`}>
                            <rect
                              x="-38"
                              y="-9"
                              width="76"
                              height="18"
                              rx="4"
                              className="fill-neutral-900 drop-shadow-xs"
                            />
                            <text
                              x="0"
                              y="4"
                              textAnchor="middle"
                              className="text-[9px] font-semibold fill-whiteboard"
                            >
                              Còn {pt.actualRemaining} SP
                            </text>
                          </g>
                        )}
                      </g>
                    )
                  })}

                  {/* X Axis Day Labels */}
                  {burndown.map((pt, i) => (
                    <g key={pt.dayLabel}>
                      <text
                        x={getX(i)}
                        y={chartHeight - paddingY + 16}
                        textAnchor="middle"
                        className={`text-[9px] ${
                          pt.isToday
                            ? 'font-bold fill-warning-600 dark:fill-warning-400'
                            : 'fill-neutral-400 font-medium'
                        }`}
                      >
                        D{i + 1}
                      </text>
                      {i % 3 === 0 && (
                        <text
                          x={getX(i)}
                          y={chartHeight - paddingY + 28}
                          textAnchor="middle"
                          className="text-[8px] fill-neutral-400"
                        >
                          {pt.dateStr}
                        </text>
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          </div>

          {/* 2-Column Details: Score Adjustments & Remaining Items */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Score Adjustments / Scope Changes Log */}
            <div className="rounded-xl border border-neutral-200 bg-whiteboard p-5 shadow-xs dark:border-neutral-700 dark:bg-neutral-800">
              <div className="flex items-center justify-between mb-3.5">
                <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                  Lịch sử điều chỉnh điểm & Scope changes
                </h4>
                <Badge variant="neutral">3 biến động</Badge>
              </div>

              <div className="space-y-3">
                {(sprint.scoreAdjustments || []).map((adj) => (
                  <div
                    key={adj.id}
                    className="flex items-start justify-between p-3 rounded-lg border border-neutral-200/80 bg-neutral-50/50 dark:border-neutral-700/80 dark:bg-neutral-900/40 text-xs"
                  >
                    <div className="space-y-1 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-primary-600 dark:text-primary-400">
                          {adj.taskCode}
                        </span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {adj.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
                        {adj.dateLabel}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 font-bold px-2 py-0.5 rounded-sm ${
                        adj.pointsDelta > 0
                          ? 'bg-warning-100 text-warning-700 dark:bg-warning-900/60 dark:text-warning-400'
                          : 'bg-success-100 text-success-700 dark:bg-success-900/60 dark:text-success-400'
                      }`}
                    >
                      {adj.pointsDelta > 0 ? `+${adj.pointsDelta} SP` : `${adj.pointsDelta} SP`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Remaining Items & Velocity forecast */}
            <div className="rounded-xl border border-neutral-200 bg-whiteboard p-5 shadow-xs dark:border-neutral-700 dark:bg-neutral-800 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                  PBI chưa hoàn thành
                </h4>
                <Badge variant="warning">{incompleteItems.length} thẻ ({incompleteSP} SP)</Badge>
              </div>

              <div className="space-y-2.5">
                {incompleteItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-neutral-200 bg-whiteboard shadow-2xs dark:border-neutral-700 dark:bg-neutral-900/60 text-xs"
                  >
                    <div className="space-y-1 truncate pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-primary-600 dark:text-primary-400">
                          {item.code}
                        </span>
                        <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">
                          {item.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-neutral-600 dark:text-neutral-300">
                        <span>Phụ trách: {item.assigneeName || 'Chưa gán'}</span>
                        <span>•</span>
                        <span>{item.criteriaCount || 'BE chưa có tiêu chí nghiệm thu'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={item.status === 'in_progress' ? 'warning' : 'neutral'}>
                        {item.status === 'in_progress' ? 'Đang làm' : 'Sẵn sàng'}
                      </Badge>
                      <span className="font-bold text-neutral-900 dark:text-neutral-100">
                        {item.storyPoints} SP
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Status Warning / Pace forecast */}
              <div className="rounded-lg border border-success-200 bg-success-50/70 p-3 text-xs text-success-800 dark:border-success-900/50 dark:bg-success-900/30 dark:text-success-300 flex items-start gap-2.5">
                <Icon name="check-circle" size={16} className="mt-0.5 shrink-0 text-success-600 dark:text-success-400" />
                <div>
                  <span className="font-bold">Thông tin tiến độ:</span> Còn {incompleteSP} SP. Ngày kết thúc: {sprint.endDate}. BE chưa cung cấp dữ liệu dự báo hoàn thành.
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Điểm PBI hoàn thành', `${sprint.completedSP} SP`, `${sprint.completedItemsCount} / ${sprint.totalItemsCount} PBI hoàn thành`],
              ['Hiệu suất luồng (Flow Efficiency)', '—', 'BE chưa có thời gian chờ và thực hiện'],
              ['Lead Time trung bình', '—', 'BE chưa có Lead Time của PBI'],
              ['WIP trung bình', '—', 'BE chưa có chuỗi lịch sử WIP'],
            ].map(([label, value, note]) => <div key={label} className="rounded-xl border border-neutral-200 bg-whiteboard p-4 shadow-2xs dark:border-neutral-700 dark:bg-neutral-800">
              <span className="text-xs text-neutral-600 dark:text-neutral-300">{label}</span>
              <div className="mt-1 text-2xl font-bold">{value}</div><p className="mt-1 text-[11px] text-neutral-500">{note}</p>
            </div>)}
          </div>
          <div className="rounded-xl border border-neutral-200 bg-whiteboard p-5 shadow-xs dark:border-neutral-700 dark:bg-neutral-800 space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider">So sánh SP hoàn thành của các Sprint</h4>
            {!comparison ? <p role="status">Đang tải so sánh...</p> : comparison.error ? <p role="alert">{comparison.error}</p> : comparison.items.length === 0 ? <p>Chưa có dữ liệu Sprint.</p> : comparison.items.map(item => <div key={item.id}>
              <div className="flex justify-between text-xs mb-1"><span>{item.name}</span><strong>{item.done} / {item.total} SP</strong></div>
              <div className="bg-neutral-100 dark:bg-neutral-700 h-2.5 rounded-full overflow-hidden"><div className="bg-primary-600 h-full rounded-full" style={{ width: `${item.total ? Math.min(100, item.done / item.total * 100) : 0}%` }} /></div>
            </div>)}
          </div>
        </div>
      )}
    </div>
  )
}
