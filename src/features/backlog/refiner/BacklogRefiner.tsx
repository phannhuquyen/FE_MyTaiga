import { DropdownSelect } from '@/components/ui'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import axios from 'axios'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import type { RefinerDraft, RefinerResponse, RefinerProblem } from '@/services/api'
import type { EpicSummary, PBI } from '../types'
import { refinerService, UncertainSaveError, validateDraft, analysisProblem } from './refinerService'
import { RefinerServiceStatus } from './RefinerServiceStatus'
import { assessBacklogDraft } from './backlogInsights'
import { refinementExamples } from './examples'
import './refiner.css'

interface Props {
  projectId: number
  canSave: boolean
  epics: EpicSummary[]
  pbis: PBI[]
  onClose: () => void
  onChanged: () => Promise<void>
  initialMode?: 'generate' | 'review'
  initialPbiId?: string
}
interface EditableDraft extends RefinerDraft {
  selected: boolean
  epicId: string
  points: string
  savedId?: number
  uncertain?: boolean
}
const listFields = [
  ['acceptanceCriteria', 'Tiêu chí nghiệm thu đề xuất'],
  ['assumptions', 'Giả định cần xác nhận'],
  ['questions', 'Câu hỏi cần làm rõ'],
  ['outOfScope', 'Ngoài phạm vi đề xuất'],
] as const

function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) return error.response?.data?.message ?? 'Chưa kết nối được dịch vụ lưu. Hãy kiểm tra kết nối và thử lại.'
  return error instanceof Error ? error.message : 'Thao tác chưa thành công. Vui lòng thử lại.'
}

export default function BacklogRefiner({ projectId, canSave, epics, pbis, onClose, onChanged, initialMode = 'generate', initialPbiId = '' }: Props) {
  const [mode, setMode] = useState<'generate' | 'review'>(initialMode)
  const [requirement, setRequirement] = useState('')
  const [pbiId, setPbiId] = useState(initialPbiId)
  const [result, setResult] = useState<RefinerResponse | null>(null)
  const [drafts, setDrafts] = useState<EditableDraft[]>([])
  const [analyzing, setAnalyzing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [approved, setApproved] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [problem, setProblem] = useState<RefinerProblem | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const problemPanel = useRef<HTMLElement>(null)
  const controller = useRef<AbortController | null>(null)
  const closeRef = useRef(onClose)
  const savingRef = useRef(false)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => {
    if (result && body.current) body.current.scrollTop = 0
  }, [result])
  useEffect(() => { if (problem) problemPanel.current?.scrollIntoView?.({ block: 'nearest' }) }, [problem])
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown(value => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    const appRoot = document.getElementById('root')
    const wasInert = appRoot?.inert ?? false
    if (appRoot) appRoot.inert = true
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!savingRef.current) closeRef.current()
      }
      if (event.key === 'Tab') {
        const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]') ?? [])
        const first = controls[0], last = controls.at(-1)
        if (event.shiftKey && (document.activeElement === first || !panel.current?.contains(document.activeElement))) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && (document.activeElement === last || !panel.current?.contains(document.activeElement))) { event.preventDefault(); first?.focus() }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      controller.current?.abort()
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = overflow
      if (appRoot) appRoot.inert = wasInert
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  const analyze = async (engine: 'gemini' | 'local-rules' = 'gemini') => {
    if (analyzing || result) return
    setError(''); setProblem(null); setStatus(''); setAnalyzing(true)
    const requestController = new AbortController()
    controller.current = requestController
    try {
      const response = await refinerService.analyze({ projectId, mode, requirement: requirement.trim(), engine,
        ...(mode === 'review' ? { pbiId: Number(pbiId) } : {}) }, requestController.signal)
      if (requestController.signal.aborted) return
      setResult(response)
      setDrafts(response.drafts.map(draft => ({ ...draft, selected: true, epicId: '', points: '' })))
      setApproved(false)
      setStatus('Đã phân tích. Hãy rà soát và chỉnh sửa bản nháp trước khi lưu.')
    } catch (err) {
      if (!requestController.signal.aborted) {
        const issue = analysisProblem(err)
        setProblem(issue)
        setCooldown(Math.ceil(issue.retryAfterSeconds ?? 0))
      }
    }
    finally { if (!requestController.signal.aborted) setAnalyzing(false) }
  }

  const edit = (index: number, changes: Partial<EditableDraft>) => {
    setDrafts(rows => rows.map((row, i) => i === index ? { ...row, ...changes } : row))
    setApproved(false); setError('')
  }
  const selected = drafts.filter(draft => draft.selected && !draft.savedId && !draft.uncertain)
  const selectedError = selected.map(draft => validateDraft(draft, draft.points) ??
    (mode === 'generate' && !epics.some(epic => epic.id === draft.epicId) ? 'Chọn Epic cho từng bản nháp được chọn.' : null)).find(Boolean)
  const hasUncertain = drafts.some(draft => draft.uncertain)
  const save = async () => {
    if (!approved || !canSave || savingRef.current || !selected.length || selectedError || hasUncertain) return
    savingRef.current = true
    setSaving(true); setError(''); setStatus('')
    let changed = false
    let failed = false
    for (let index = 0; index < drafts.length; index++) {
      const draft = drafts[index]
      if (!draft.selected || draft.savedId || draft.uncertain) continue
      try {
        const saved = mode === 'review' && result?.source
          ? await refinerService.update(projectId, result.source, draft)
          : await refinerService.create(projectId, Number(draft.epicId), draft, draft.points)
        changed = true
        setDrafts(rows => rows.map((row, i) => i === index ? { ...row, savedId: saved.pbiId, selected: false } : row))
      } catch (err) {
        failed = true
        if (err instanceof UncertainSaveError) setDrafts(rows => rows.map((row, i) => i === index ? { ...row, uncertain: true } : row))
        setError(errorMessage(err))
        break
      }
    }
    if (changed) {
      try { await onChanged() }
      catch { setError('Đã lưu PBI, nhưng chưa tải lại được danh sách. Hãy đóng công cụ và tải lại Backlog; không tạo lại các bản nháp đã lưu.') }
    }
    if (!failed && changed) setStatus(mode === 'review' ? 'Đã cập nhật nội dung PBI. Các thuộc tính khác được giữ nguyên.' : 'Đã tạo các PBI đã chọn. Các bản nháp chưa chọn vẫn có thể chỉnh sửa và lưu tiếp.')
    setApproved(false); setSaving(false); savingRef.current = false
    if (!failed && changed && mode === 'generate') closeRef.current()
  }
  const reset = () => { setResult(null); setDrafts([]); setProblem(null); setError(''); setStatus(''); setApproved(false); setConfirmReset(false) }
  const validInput = mode === 'generate' ? requirement.trim().length >= 20 : !!pbiId

  return createPortal(
    <div className="refiner-overlay" onClick={event => { if (event.target === event.currentTarget && !savingRef.current) onClose() }}>
      <div className="refiner-dialog" ref={panel} role="dialog" aria-modal="true" aria-labelledby="refiner-title" aria-describedby="refiner-intro">
        <header className="refiner-header">
          <div className="flex items-center gap-3 min-w-0">
            <span className="refiner-emblem"><Icon name="sparkles" size={22} /></span>
            <div><h2 id="refiner-title" className="text-body-lg font-bold text-neutral-900">AI Backlog Refiner</h2>
              <p id="refiner-intro" className="text-xs text-neutral-500">Làm rõ yêu cầu · Rà soát chất lượng · Duyệt trước khi lưu</p></div>
          </div>
          <Button variant="ghost" onClick={onClose} disabled={saving} aria-label="Đóng AI Backlog Refiner"><Icon name="close" size={20} /></Button>
        </header>
        <div className="refiner-body" ref={body} aria-busy={analyzing || saving}>
          <ol className="refiner-steps" aria-label="Các bước làm rõ yêu cầu">
            <li aria-current={!result ? 'step' : undefined}><span>1</span>Yêu cầu</li>
            <li aria-current={result && drafts.some(draft => !draft.savedId) ? 'step' : undefined}><span>2</span>Rà soát</li>
            <li aria-current={result && drafts.every(draft => !!draft.savedId) ? 'step' : undefined}><span>3</span>Lưu vào Backlog</li>
          </ol>
          {!canSave && <p className="refiner-notice">Bạn có thể phân tích và xem bản nháp. Chỉ quản lý của dự án đang hoạt động được lưu thay đổi.</p>}
          {!result ? <form onSubmit={event => { event.preventDefault(); if (!cooldown) void analyze() }} className="space-y-5">
            <RefinerServiceStatus />
            <div className="refiner-modes" role="group" aria-label="Chế độ phân tích">
              <Button data-initial-focus variant={mode === 'generate' ? 'primary' : 'outline'} aria-pressed={mode === 'generate'} disabled={analyzing} onClick={() => { setMode('generate'); setError('') }} type="button">Từ yêu cầu mới</Button>
              <Button variant={mode === 'review' ? 'primary' : 'outline'} aria-pressed={mode === 'review'} disabled={analyzing} onClick={() => { setMode('review'); setError('') }} type="button">Rà soát PBI hiện có</Button>
            </div>
            <div className="refiner-introduction"><h3>Biến ý tưởng thành yêu cầu rõ ràng</h3><p>Nhận bản nháp PBI, tiêu chí nghiệm thu và các câu hỏi cần làm rõ. Mọi đề xuất đều có thể sửa trước khi lưu.</p>
              {mode === 'generate' && <div className="refiner-example-actions"><span>Thử một yêu cầu:</span>{refinementExamples.map(example => <Button key={example.label} size="sm" variant="outline" type="button" disabled={analyzing} onClick={() => { setRequirement(example.text); setProblem(null) }}>{example.label}</Button>)}</div>}
            </div>
            {mode === 'review' && <label className="refiner-field">PBI cần rà soát
              <DropdownSelect aria-label="PBI cần rà soát" value={pbiId} onChange={event => setPbiId(event.target.value)} required disabled={analyzing}>
                <option value="">Chọn PBI trong dự án</option>
                {pbis.map(pbi => <option key={pbi.id} value={pbi.id}>{pbi.code} — {pbi.title}</option>)}
              </DropdownSelect>
              {!pbis.length && <span className="text-xs text-neutral-500">Chưa có PBI để rà soát. Hãy thử chế độ yêu cầu mới.</span>}
            </label>}
            <label className="refiner-field">{mode === 'generate' ? 'Yêu cầu của bạn' : 'Hướng dẫn bổ sung (không bắt buộc)'}
              <textarea aria-label={mode === 'generate' ? 'Yêu cầu của bạn' : 'Hướng dẫn bổ sung (không bắt buộc)'} value={requirement} onChange={event => setRequirement(event.target.value)} required={mode === 'generate'} minLength={mode === 'generate' ? 20 : undefined} maxLength={6000} rows={6} disabled={analyzing}
                placeholder={mode === 'generate' ? 'Mô tả ai cần tính năng, muốn làm gì và kết quả mong muốn…' : 'Ví dụ: tập trung vào tiêu chí nghiệm thu và trường hợp không có quyền.'} />
              <span className="refiner-hint">{requirement.length}/6.000 ký tự{mode === 'generate' ? ' · Tối thiểu 20 ký tự' : ' · Nội dung PBI mới nhất sẽ được đọc từ Backend'}</span>
            </label>
            <p className="refiner-notice">Khi Gemini được cấu hình, nội dung bạn nhập{mode === 'review' ? ' và tiêu đề/mô tả PBI đã chọn' : ''} cùng tên dự án sẽ được gửi đến Gemini để phân tích. Chỉ nhập thông tin phù hợp để chia sẻ. Bản nháp chưa được lưu vào Backlog.</p>
            <div className="flex flex-wrap gap-2 items-center">
              <Button type="submit" disabled={analyzing || !validInput || cooldown > 0} leftIcon={<Icon name="sparkles" size={16} />}>{analyzing ? 'Đang phân tích…' : cooldown > 0 ? `Thử lại sau ${cooldown}s` : 'Phân tích yêu cầu'}</Button>
              <Button variant="outline" type="button" disabled={analyzing || !validInput || (problem?.code === 'REFINER_BUSY' && cooldown > 0)} onClick={() => void analyze('local-rules')}>Kiểm tra cơ bản (không dùng AI)</Button>
              {analyzing && <Button variant="outline" type="button" onClick={() => { controller.current?.abort(); setAnalyzing(false); setStatus('Đã hủy phân tích.') }}>Hủy phân tích</Button>}
            </div>
          </form> : <div className="space-y-5">
            <div className="refiner-result-head"><span className="refiner-provider">{result.provider === 'gemini' ? 'Gemini AI' : 'Quy tắc cục bộ · Không phải AI'}</span>
              <Button variant="outline" size="sm" onClick={() => drafts.some(draft => !draft.savedId) ? setConfirmReset(true) : reset()} disabled={saving}>Phân tích yêu cầu khác</Button></div>
            <p className="refiner-notice">{result.notice}</p>
            <p className="text-body-sm text-neutral-700 whitespace-pre-wrap">{result.summary}</p>
            {result.issues.length > 0 && <section aria-label="Điểm cần cải thiện" className="refiner-issues"><h3 className="font-semibold text-neutral-900">Điểm cần cải thiện</h3>
              {result.issues.map((issue, index) => <div key={index} className="refiner-issue"><Icon name={issue.severity === 'warning' ? 'alert-circle' : 'info'} size={16} /><div><p className="font-semibold">{issue.message}</p><p>{issue.suggestion}</p></div></div>)}
            </section>}
            {result.source && <details className="refiner-original" open><summary>Nội dung gốc — PBI #{result.source.pbiId}</summary><p className="font-semibold mt-2">{result.source.title}</p><p className="whitespace-pre-wrap mt-2">{result.source.description || 'Chưa có mô tả.'}</p></details>}
            <p className="refiner-hint">Các tiêu chí, giả định, câu hỏi và phạm vi sẽ được lưu thành các mục trong mô tả vì Backend chưa có trường riêng.</p>
            {!epics.length && mode === 'generate' && <p className="refiner-notice">Dự án chưa có Epic. Bạn vẫn có thể sửa bản nháp; cần tạo Epic trước khi lưu PBI.</p>}
            {drafts.map((draft, index) => { const insight = assessBacklogDraft(draft, pbis, result.source?.pbiId); return <article className="refiner-draft" key={index} aria-label={`Bản nháp ${index + 1}`}>
              <div className="refiner-draft-heading"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={draft.selected} disabled={saving || !!draft.savedId || draft.uncertain} onChange={event => edit(index, { selected: event.target.checked })} />Bản nháp {index + 1}</label>
                <span className="refiner-readiness-count">Sẵn sàng: {insight.score}/{insight.checks.length}</span>
                {draft.savedId && <span className="text-primary-700 font-semibold" role="status">Đã lưu PBI #{draft.savedId}</span>}
                {draft.uncertain && <span className="text-danger-700 font-semibold">Cần kiểm tra kết quả lưu</span>}
              </div>
              <section className="refiner-readiness" aria-label={`Checklist sẵn sàng của bản nháp ${index + 1}`}>
                <h4>Checklist trước khi đưa vào Backlog</h4>
                <ul>{insight.checks.map(check => <li key={check.label} data-passed={check.passed}>
                  <span aria-hidden="true">{check.passed ? '✓' : '!'}</span><div><strong>{check.label}</strong><small>{check.detail}</small></div>
                </li>)}</ul>
                {insight.duplicate && <p className="refiner-duplicate" role="status">Có thể gần trùng với {insight.duplicate.code}: “{insight.duplicate.title}” ({Math.round(insight.duplicate.similarity * 100)}% từ khóa trùng). Hãy so sánh trước khi lưu.</p>}
                <p className="refiner-hint">Checklist và so khớp tiêu đề chạy cục bộ trên backlog đang tải; đây là tín hiệu rà soát, không thay thế quyết định của nhóm.</p>
              </section>
              <fieldset disabled={saving || !!draft.savedId || draft.uncertain} className="space-y-4 min-w-0">
                <label className="refiner-field">Tiêu đề bản nháp {index + 1}<input maxLength={255} value={draft.title} onChange={event => edit(index, { title: event.target.value })} /></label>
                <label className="refiner-field">Mô tả bản nháp {index + 1}<textarea rows={4} maxLength={10000} value={draft.description} onChange={event => edit(index, { description: event.target.value })} /></label>
                <div className="refiner-grid">{listFields.map(([field, label]) => <label className="refiner-field" key={field}>{label} — bản nháp {index + 1}
                  <textarea rows={3} maxLength={10000} value={draft[field].join('\n')} placeholder="Mỗi dòng là một mục" onChange={event => edit(index, { [field]: event.target.value.split('\n') })} />
                </label>)}</div>
                {mode === 'generate' && <div className="refiner-grid">
                  <label className="refiner-field">Epic — bản nháp {index + 1}<DropdownSelect aria-label={`Epic — bản nháp ${index + 1}`} value={draft.epicId} onChange={event => edit(index, { epicId: event.target.value })}><option value="">Chọn Epic (bắt buộc)</option>{epics.map(epic => <option key={epic.id} value={epic.id}>{epic.name}</option>)}</DropdownSelect></label>
                  <label className="refiner-field">Story point — bản nháp {index + 1}<input aria-label={`Story point — bản nháp ${index + 1}`} type="number" min={0} max={2147483647} step={1} value={draft.points} placeholder="Chưa ước lượng" onChange={event => edit(index, { points: event.target.value })} /><span className="refiner-hint">Để trống sẽ lưu 0; nhóm tự ước lượng. PBI mới có trạng thái Mới và ưu tiên Trung bình.</span></label>
                </div>}
              </fieldset>
            </article> })}
            {confirmReset && <div className="refiner-notice" role="group" aria-label="Xác nhận bỏ bản nháp"><p className="mb-2">Bỏ các bản nháp chưa lưu để phân tích yêu cầu khác? Các PBI đã lưu vẫn được giữ lại.</p><div className="flex gap-2"><Button variant="outline" onClick={() => setConfirmReset(false)}>Giữ bản nháp</Button><Button onClick={reset}>Bỏ bản nháp</Button></div></div>}
          </div>}
          {problem && <section ref={problemPanel} role="alert" className="refiner-unavailable mt-4">
            <Icon name="alert-circle" size={22} /><div><h3>{['AUTH_REQUIRED', 'PROJECT_ACCESS_DENIED', 'INVALID_REQUEST'].includes(problem.code) ? 'Chưa thể phân tích yêu cầu' : 'AI hiện không khả dụng'}</h3>
              <p>{problem.message}</p><p>Nội dung đã nhập vẫn được giữ nguyên và chưa có PBI nào được tạo.</p>
              {problem.retryable && <Button type="button" variant="outline" size="sm" disabled={analyzing || cooldown > 0 || !validInput} onClick={() => void analyze()}>{cooldown > 0 ? `Thử lại sau ${cooldown}s` : 'Thử lại với AI'}</Button>}
              {problem.requestId && <details><summary>Thông tin hỗ trợ</summary><code>Mã yêu cầu: {problem.requestId}</code></details>}
            </div></section>}
          {error && <p role="alert" className="refiner-error mt-4">{error}</p>}
          <p role="status" aria-live="polite" className="text-body-sm text-primary-700 mt-3">{status}</p>
        </div>
        {result && <footer className="refiner-footer">
          {selectedError && <p className="text-xs text-danger-700">{selectedError}</p>}
          <label className="refiner-approval"><input type="checkbox" checked={approved} onChange={event => setApproved(event.target.checked)} disabled={saving || !canSave || hasUncertain || !selected.length} />Tôi đã rà soát nội dung và đồng ý lưu {selected.length} bản nháp đã chọn.</label>
          <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={saving}>Đóng</Button>
            <Button onClick={save} disabled={saving || !canSave || !approved || !selected.length || !!selectedError || hasUncertain}>{saving ? 'Đang lưu…' : mode === 'review' ? 'Lưu nội dung PBI' : `Tạo ${selected.length} PBI đã chọn`}</Button></div>
        </footer>}
      </div>
    </div>, document.body,
  )
}
