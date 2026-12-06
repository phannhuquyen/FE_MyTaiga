import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import type { RefinerHealth } from '@/services/api'
import { refinerService } from './refinerService'

export function RefinerServiceStatus() {
  const [state, setState] = useState<{ health?: RefinerHealth; failed?: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    refinerService.health(controller.signal).then(health => {
      if (!controller.signal.aborted) setState({ health })
    }).catch(() => { if (!controller.signal.aborted) setState({ failed: true }) })
    return () => controller.abort()
  }, [attempt])
  const health = state?.health
  const degraded = state?.failed || (health && (!health.backendReachable || !health.aiConfigured))
  return <section className="refiner-service-status" aria-label="Trạng thái dịch vụ Refiner">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-neutral-800 flex items-center gap-2"><Icon name="check-circle" size={16} />Trạng thái dịch vụ</h3>
      <Button type="button" size="sm" variant="ghost" onClick={() => { setState(null); setAttempt(value => value + 1) }} disabled={!state} aria-label="Kiểm tra lại dịch vụ"><Icon name="refresh" size={14} />Kiểm tra lại</Button></div>
    <div className="refiner-health-chips" role="status">
      {!state ? <span>Đang kiểm tra kết nối…</span> : <>
        <span data-state={state.failed ? 'unavailable' : 'ready'}>Refiner: {state.failed ? 'Mất kết nối' : 'Đã kết nối'}</span>
        <span data-state={health?.backendReachable ? 'ready' : 'unavailable'}>.NET: {health?.backendReachable ? 'Có phản hồi' : 'Chưa kết nối'}</span>
        <span data-state={health?.aiConfigured ? 'ready' : 'unavailable'}>Gemini: {health ? health.aiConfigured ? 'Đã cấu hình' : 'Chưa cấu hình' : 'Chưa xác định'}</span>
      </>}
    </div>
    <p className={degraded ? 'text-warning-800' : 'text-neutral-500'}>{degraded
      ? 'AI có thể chưa khả dụng. Bạn vẫn có thể soạn yêu cầu; hãy thử lại khi kết nối được khôi phục.'
      : 'Cấu hình Gemini sẽ được xác minh khi phân tích. Trạng thái kết nối chưa xác nhận quyền truy cập dữ liệu.'}</p>
  </section>
}
