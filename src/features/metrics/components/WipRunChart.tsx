import { useState } from 'react'
import { createPortal } from 'react-dom'
import { chartColors } from '@/lib/chartColors'
import { Icon } from '@/components/ui'
import type { WipRunPoint } from '../types'

interface WipRunChartProps {
  data: WipRunPoint[]
  wipLimit?: number
  historyNote?: string
}

export function WipRunChart({ data, wipLimit = 8, historyNote }: WipRunChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number } | null>(null)

  const chartHeight = 220
  const chartWidth = 740
  const paddingLeft = 40
  const paddingRight = 30
  const paddingTop = 25
  const paddingBottom = 30

  const innerWidth = chartWidth - paddingLeft - paddingRight
  const innerHeight = chartHeight - paddingTop - paddingBottom

  const maxY = Math.max(10, wipLimit, ...data.map(item => item.actualWip))
  const minY = 0

  const getX = (index: number) => {
    if (data.length <= 1) return paddingLeft
    return paddingLeft + (index / (data.length - 1)) * innerWidth
  }

  const getY = (val: number) => {
    return paddingTop + innerHeight - (val / (maxY - minY)) * innerHeight
  }

  const pointsString = data
    .map((d, i) => `${getX(i)},${getY(d.actualWip)}`)
    .join(' ')

  const limitY = getY(wipLimit)

  return (
    <div className="space-y-4">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
            Xu hướng số lượng việc dở dang (WIP Run Chart)
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {data.length ? 'Số Task đang làm hoặc chờ kiểm duyệt theo ngày' : 'Chưa có mốc lịch sử WIP trong khoảng đã chọn'}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-primary-700 dark:bg-primary-400 inline-block" />
            <span>WIP thực tế (hàng ngày)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 border-t border-dashed border-neutral-400 inline-block" />
            <span>Ngưỡng WIP trần (WIP Limit: {wipLimit})</span>
          </div>
          <span className="px-2 py-0.5 bg-neutral-100 dark:bg-neutral-800 text-[11px] text-neutral-500 rounded">
            Cuối ngày UTC · hôm nay cập nhật theo thời điểm hiện tại
          </span>
        </div>
      </div>

      {/* SVG Chart Container */}
      <div className="w-full bg-neutral-50/50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-700/80 rounded-xl p-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-auto min-w-[620px] select-none"
        >
          {/* Horizontal grid lines & Y labels */}
          {[0, 2, 4, 6, 8, 10].map((val) => {
            const y = getY(val)
            return (
              <g key={val}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={chartWidth - paddingRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-neutral-200 dark:text-neutral-800"
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="text-[10px] fill-neutral-400"
                >
                  {val}
                </text>
              </g>
            )
          })}

          {/* WIP Limit Dashed Line */}
          <line
            x1={paddingLeft}
            y1={limitY}
            x2={chartWidth - paddingRight}
            y2={limitY}
            stroke={chartColors.neutral}
            strokeDasharray="4 3"
            strokeWidth="1.5"
          />
          <text
            x={chartWidth - paddingRight}
            y={limitY - 6}
            textAnchor="end"
            className="text-[9px] font-semibold fill-neutral-500"
          >
            NGƯỠNG TRẦN: {wipLimit} THẺ
          </text>

          {/* Actual WIP Polyline */}
          <polyline
            points={pointsString}
            fill="none"
            stroke={chartColors.primary}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {data.map((d, i) => {
            const cx = getX(i)
            const cy = getY(d.actualWip)
            const isHovered = hoveredIndex === i

            return (
              <g
                key={d.date}
                className="cursor-pointer"
                onMouseEnter={event => {
                  setHoveredIndex(i)
                  const svg = event.currentTarget.ownerSVGElement
                  const matrix = svg?.getScreenCTM()
                  if (!matrix) return
                  const point = svg!.createSVGPoint()
                  point.x = cx
                  point.y = cy
                  const screenPoint = point.matrixTransform(matrix)
                  setTooltipPosition({
                    x: Math.min(Math.max(12, screenPoint.x), window.innerWidth - 268),
                    y: Math.max(12, screenPoint.y - 68),
                  })
                }}
                onMouseLeave={() => {
                  setHoveredIndex(null)
                  setTooltipPosition(null)
                }}
              >
                {/* Vertical dash on hover */}
                {isHovered && (
                  <line
                    x1={cx}
                    y1={paddingTop}
                    x2={cx}
                    y2={paddingTop + innerHeight}
                    stroke={chartColors.primary}
                    strokeDasharray="2 2"
                    strokeWidth="1"
                    opacity="0.4"
                  />
                )}

                {/* Circle */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5.5 : 3.5}
                  fill={chartColors.white}
                  stroke={chartColors.primary600}
                  strokeWidth={isHovered ? 2.5 : 2}
                  className="transition-all"
                />

                {/* X axis date labels */}
                <text
                  x={cx}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isHovered ? 'font-bold fill-neutral-900 dark:fill-neutral-100' : 'fill-neutral-400'
                  }`}
                >
                  {d.date}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {hoveredIndex !== null && tooltipPosition && data[hoveredIndex] && createPortal(
        <div
          className="pointer-events-none fixed z-[10000] rounded-md bg-neutral-900 px-3 py-2 text-whiteboard shadow-lg"
          style={{ left: tooltipPosition.x, top: tooltipPosition.y }}
        >
          <div className="whitespace-nowrap text-[11px] font-semibold">
            {data[hoveredIndex].date}: {data[hoveredIndex].actualWip} thẻ
          </div>
          <div className="mt-0.5 whitespace-nowrap text-[10px]">
            Đang làm {data[hoveredIndex].inProgress ?? '—'} · Chờ duyệt {data[hoveredIndex].inReview ?? '—'}
          </div>
        </div>,
        document.body,
      )}

      {/* History coverage note */}
      <div className="p-3 bg-info-50/60 dark:bg-info-900/20 border border-info-200 dark:border-info-800/60 rounded-xl flex items-start gap-2.5 text-xs text-info-900 dark:text-info-200">
        <Icon name="info" size={16} className="text-info-600 shrink-0 mt-0.5" />
        <div>
          <strong>Nguồn và phạm vi:</strong> {historyNote || 'Lịch sử được tổng hợp từ các lần chuyển trạng thái Task do BE ghi nhận.'}
        </div>
      </div>
    </div>
  )
}
