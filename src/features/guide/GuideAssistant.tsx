import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '@/components/ui'
import { guideApi, type GuideChatResponse, type GuideMessage } from '@/services/api'
import './guide.css'

type Message = GuideMessage & { result?: GuideChatResponse }
const suggestions = ['Làm sao để bắt đầu dùng MyTaiga?', 'Cách tạo Task trên Kanban?', 'Cách tạo và bắt đầu Sprint?']

export default function GuideAssistant() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [failedQuestion, setFailedQuestion] = useState('')
  const controller = useRef<AbortController | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: 'nearest' }) }, [open, messages, pending, error])

  function close() { setOpen(false); launcherRef.current?.focus() }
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

  return <div className="guide-assistant">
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
            <span className="guide-speaker">{message.role === 'user' ? 'Bạn' : message.result?.provider === 'gemini' ? 'Trợ lý · Gemini' : 'Trợ lý · Tài liệu có sẵn'}</span>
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
        <p>Câu hỏi được gửi tới Gemini khi khả dụng. Không nhập mật khẩu hoặc thông tin nhạy cảm.</p>
      </form>
    </section> : null}
    <button ref={launcherRef} type="button" className="guide-launcher" aria-label={open ? 'Thu gọn trợ lý MyTaiga' : 'Mở trợ lý MyTaiga'} aria-expanded={open} aria-controls="mytaiga-guide" onClick={() => open ? close() : setOpen(true)}><Icon name={open ? 'chevron-down' : 'sparkles'} size={22} /><span>Trợ lý MyTaiga</span></button>
  </div>
}
