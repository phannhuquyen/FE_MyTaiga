import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '@/components/ui'
import { guideApi, type GuideChatResponse, type GuideMessage } from '@/services/api'
import './guide.css'

type Message = GuideMessage & { result?: GuideChatResponse }
type GuidePlacement = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
type LauncherOffset = { x: number; y: number }
const suggestions = ['Làm sao để bắt đầu dùng MyTaiga?', 'Cách tạo Task trên Kanban?', 'Cách tạo và bắt đầu Sprint?']
const LAUNCHER_POSITION_KEY = 'mytaiga-guide-launcher-offset'

export default function GuideAssistant() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [failedQuestion, setFailedQuestion] = useState('')
  const [placement, setPlacement] = useState<GuidePlacement>('bottom-right')
  const [launcherOffset, setLauncherOffset] = useState<LauncherOffset>(() => {
    try {
      const saved = localStorage.getItem(LAUNCHER_POSITION_KEY)
      return saved ? JSON.parse(saved) as LauncherOffset : { x: 0, y: 0 }
    } catch { return { x: 0, y: 0 } }
  })
  const dragStart = useRef<{ pointerId: number; x: number; y: number; offset: LauncherOffset; rect: DOMRect } | null>(null)
  const didDrag = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: 'nearest' }) }, [open, messages, pending, error])

  useLayoutEffect(() => {
    const keepLauncherVisible = () => {
      const launcher = launcherRef.current
      if (!launcher) return
      const rect = launcher.getBoundingClientRect()
      const margin = 12
      const correctionX = rect.left < margin
        ? margin - rect.left
        : rect.right > window.innerWidth - margin
          ? window.innerWidth - margin - rect.right
          : 0
      const correctionY = rect.top < margin
        ? margin - rect.top
        : rect.bottom > window.innerHeight - margin
          ? window.innerHeight - margin - rect.bottom
          : 0
      if (correctionX || correctionY) {
        setLauncherOffset(current => ({ x: current.x + correctionX, y: current.y + correctionY }))
      }
    }

    keepLauncherVisible()
    window.addEventListener('resize', keepLauncherVisible)
    return () => window.removeEventListener('resize', keepLauncherVisible)
  }, [])

  useLayoutEffect(() => {
    const container = containerRef.current
    const launcher = launcherRef.current
    if (!container || !launcher) return

    let frame = 0
    const updatePlacement = () => {
      frame = 0
      const launcherRect = launcher.getBoundingClientRect()
      const panelRect = container.querySelector<HTMLElement>('.guide-panel')?.getBoundingClientRect()
      const width = Math.max(launcherRect.width, panelRect?.width ?? 0)
      const height = launcherRect.height + (panelRect ? panelRect.height + 12 : 0)
      const margin = window.matchMedia('(max-width: 480px)').matches ? 12 : 24
      const topMargin = window.matchMedia('(max-width: 480px)').matches ? 12 : 20
      const controls = Array.from(document.querySelectorAll<HTMLElement>(
        'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [tabindex="0"]',
      )).filter(control => {
        if (container.contains(control) || !control.isConnected || control.matches(':disabled')) return false
        if (control.parentElement?.closest('button, a[href], input, select, textarea, [role="button"]')) return false
        const rect = control.getBoundingClientRect()
        const style = window.getComputedStyle(control)
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05
      })

      const placements = Array.from(new Set<GuidePlacement>([placement, 'bottom-right', 'bottom-left', 'top-right', 'top-left']))
      let bestPlacement = placements[0]
      let bestScore = Number.POSITIVE_INFINITY

      for (const candidate of placements) {
        const left = candidate.endsWith('left')
        const top = candidate.startsWith('top')
        const x = left ? margin : window.innerWidth - width - margin
        const y = top ? topMargin : window.innerHeight - height - topMargin
        const candidateRect = { left: x, top: y, right: x + width, bottom: y + height }
        let score = 0

        for (const control of controls) {
          const rect = control.getBoundingClientRect()
          const overlapWidth = Math.max(0, Math.min(candidateRect.right, rect.right) - Math.max(candidateRect.left, rect.left))
          const overlapHeight = Math.max(0, Math.min(candidateRect.bottom, rect.bottom) - Math.max(candidateRect.top, rect.top))
          if (overlapWidth > 4 && overlapHeight > 4) score += 10000 + overlapWidth * overlapHeight
        }

        if (score < bestScore) {
          bestScore = score
          bestPlacement = candidate
        }
      }

      setPlacement(current => current === bestPlacement ? current : bestPlacement)
    }

    const schedulePlacement = () => {
      if (!frame) frame = window.requestAnimationFrame(updatePlacement)
    }

    updatePlacement()
    window.addEventListener('resize', schedulePlacement)
    window.addEventListener('scroll', schedulePlacement, true)
    const observer = new MutationObserver(records => {
      if (records.some(record => !container.contains(record.target))) schedulePlacement()
    })
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'] })

    return () => {
      window.removeEventListener('resize', schedulePlacement)
      window.removeEventListener('scroll', schedulePlacement, true)
      observer.disconnect()
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [pathname, open, placement])

  function close() { setOpen(false); launcherRef.current?.focus() }
  function handleLauncherPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return
    didDrag.current = false
    const rect = event.currentTarget.getBoundingClientRect()
    dragStart.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, offset: launcherOffset, rect }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function handleLauncherPointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const start = dragStart.current
    if (!start || start.pointerId !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) + Math.abs(dy) > 4) didDrag.current = true
    if (!didDrag.current) return
    const minX = -start.rect.left + start.offset.x
    const maxX = window.innerWidth - start.rect.right + start.offset.x
    const minY = -start.rect.top + start.offset.y
    const maxY = window.innerHeight - start.rect.bottom + start.offset.y
    setLauncherOffset({ x: Math.min(maxX, Math.max(minX, start.offset.x + dx)), y: Math.min(maxY, Math.max(minY, start.offset.y + dy)) })
  }
  function handleLauncherPointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    if (dragStart.current?.pointerId !== event.pointerId) return
    dragStart.current = null
    try { localStorage.setItem(LAUNCHER_POSITION_KEY, JSON.stringify(launcherOffset)) } catch { /* storage can be unavailable */ }
  }
  function reset() {
    controller.current?.abort()
    controller.current = null
    setMessages([]); setError(''); setFailedQuestion(''); setPending(false); setInput('')
    inputRef.current?.focus()
  }
  async function ask(question: string) {
    const text = question.trim()
    if (!text || text.length > 2000 || controller.current) return
    const abort = new AbortController()
    controller.current = abort
    const history = messages.slice(-8).map(({ role, text: value }) => ({ role, text: value.slice(0, 2000) }))
    setMessages(prev => [...prev, { role: 'user', text }])
    setInput(''); setError(''); setFailedQuestion(''); setPending(true)
    try {
      const result = await guideApi.chat({ message: text, page: pathname, history }, abort.signal)
      if (!abort.signal.aborted) setMessages(prev => [...prev, { role: 'assistant', text: result.answer, result }])
    } catch (cause) {
      if (!abort.signal.aborted) {
        const status = (cause as { response?: { status?: number } }).response?.status
        setError(status === 429 ? 'Bạn gửi hơi nhanh. Hãy thử lại sau một phút.' : 'Chưa kết nối được trợ lý. Vui lòng thử lại sau.')
        setFailedQuestion(text)
      }
    } finally {
      if (controller.current === abort) { controller.current = null; setPending(false) }
    }
  }

  return createPortal(<div ref={containerRef} className="guide-assistant" data-placement={placement}>
    {open ? <section id="mytaiga-guide" role="region" aria-label="Trợ lý hướng dẫn MyTaiga" className="guide-panel" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}>
      <header className="guide-header">
        <span className="guide-avatar"><Icon name="sparkles" size={22} /></span>
        <div className="guide-heading"><h2>Trợ lý MyTaiga</h2><p>Hướng dẫn bạn từng bước</p></div>
        <button type="button" onClick={reset} aria-label="Bắt đầu hội thoại mới" title="Hội thoại mới"><Icon name="refresh" size={18} /></button>
        <button type="button" onClick={close} aria-label="Đóng trợ lý"><Icon name="close" size={20} /></button>
      </header>
      <div className="guide-conversation">
        <div className="guide-welcome"><Icon name="help-circle" size={28} /><h3>Bạn cần hỗ trợ gì?</h3><p>Hỏi về dự án, công việc, Sprint hoặc màn hình bạn đang dùng.</p></div>
        {messages.length === 0 ? <div className="guide-suggestions">{suggestions.map(question => <button type="button" key={question} onClick={() => void ask(question)}>{question}<Icon name="arrow-right" size={15} /></button>)}</div> : null}
        <div role="log" aria-label="Hội thoại hướng dẫn" aria-live="polite" aria-relevant="additions">
          {messages.map((message, index) => <article key={index} className={`guide-message guide-message-${message.role}`}>
            <span className="guide-speaker">{message.role === 'user' ? 'Bạn' : message.result?.provider === 'gemini' ? 'Trợ lý · Gemini' : message.result?.provider === 'project-data' ? 'Trợ lý · Dữ liệu MyTaiga' : 'Trợ lý · Tài liệu có sẵn'}</span>
            <p>{message.text}</p>
            {message.result ? <><small>{message.result.notice}</small><div className="guide-links">{message.result.links.filter(link => /^\/(?:projects(?:\/[1-9]\d*\/(?:dashboard|kanban|backlog|sprints|epics|bugs|metrics|members|chat))?|profile|notifications|admin\/users)$/.test(link.path)).map((link, i) => <Link key={i} to={link.path}>{link.title}<Icon name="arrow-right" size={13} /></Link>)}</div></> : null}
          </article>)}
        </div>
        {pending ? <p role="status" className="guide-status">Đang tìm hướng dẫn…</p> : null}
        {error ? <div role="alert" className="guide-error"><p>{error}</p><button type="button" onClick={() => void ask(failedQuestion)}>Thử lại</button></div> : null}
        <div ref={endRef} />
      </div>
      <form className="guide-form" onSubmit={e => { e.preventDefault(); void ask(input) }}>
        <label htmlFor="guide-question" className="sr-only">Câu hỏi hướng dẫn</label>
        <div className="guide-compose"><textarea ref={inputRef} id="guide-question" placeholder="Nhập câu hỏi của bạn…" value={input} maxLength={2000} rows={2} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(input) } }} /><button type="submit" disabled={pending || !input.trim()} aria-label="Gửi câu hỏi"><Icon name="send" size={19} /></button></div>
        <p>Câu hỏi hướng dẫn có thể gửi tới Gemini; số liệu dự án được tra cứu riêng từ MyTaiga. Không nhập mật khẩu hoặc thông tin nhạy cảm.</p>
      </form>
    </section> : null}
    <button ref={launcherRef} type="button" className="guide-launcher" style={{ transform: `translate(${launcherOffset.x}px, ${launcherOffset.y}px)` }} onPointerDown={handleLauncherPointerDown} onPointerMove={handleLauncherPointerMove} onPointerUp={handleLauncherPointerUp} onPointerCancel={handleLauncherPointerUp} aria-label={open ? 'Thu gọn trợ lý MyTaiga' : 'Mở trợ lý MyTaiga'} aria-expanded={open} aria-controls="mytaiga-guide" title="Kéo để di chuyển trợ lý" onClick={() => { if (didDrag.current) { didDrag.current = false; return } open ? close() : setOpen(true) }}><Icon name={open ? 'chevron-down' : 'sparkles'} size={22} /><span>Trợ lý MyTaiga</span></button>
  </div>, document.body)
}
