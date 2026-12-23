import { useEffect, useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui'
import { api } from '@/services/api'
import { authStorage } from '@/lib/tokenStorage'
import type { ChatMember, Conversation } from '../types'

interface Props {
  conversation: Conversation | null
  members: ChatMember[]
  onClose: () => void
  onRename: (roomId: string, name: string) => void
}

export function ManageChannelModal({ conversation, members, onClose, onRename }: Props) {
  const [name, setName] = useState(conversation?.name ?? '')
  const [participantIds, setParticipantIds] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const currentUserId = authStorage.getUserId()
  const roomId = conversation?.id ?? ''

  useEffect(() => {
    if (!conversation) return
    const numericRoomId = Number(roomId)
    if (!Number.isSafeInteger(numericRoomId) || numericRoomId <= 0) return
    let cancelled = false
    setLoading(true)
    api.chat.listParticipants(numericRoomId).then((response) => {
      if (!cancelled) setParticipantIds(response.data.map((participant) => String(participant.userId)))
    }).catch(() => {
      if (!cancelled) setError('Không tải được thành viên của nhóm.')
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [conversation, roomId])

  if (!conversation) return null

  const filteredMembers = members.filter((member) => `${member.name} ${member.email ?? ''} ${member.department ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  const toggle = (id: string) => setParticipantIds((current) => current.includes(id) ? current.filter((participantId) => participantId !== id) : [...current, id])

  const save = async () => {
    const numericRoomId = Number(roomId)
    if (!Number.isSafeInteger(numericRoomId) || numericRoomId <= 0) {
      setError('Nhóm này chưa có ID từ máy chủ nên chưa thể cập nhật thành viên.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const current = new Set(participantIds)
      const original = new Set((await api.chat.listParticipants(numericRoomId)).data.map((item) => String(item.userId)))
      const toAdd = [...current].filter((id) => !original.has(id)).map(Number).filter(Number.isSafeInteger)
      const toRemove = [...original].filter((id) => !current.has(id) && id !== currentUserId).map(Number).filter(Number.isSafeInteger)
      if (toAdd.length) await api.chat.addParticipants(numericRoomId, toAdd)
      for (const id of toRemove) await api.chat.removeParticipant(numericRoomId, id)
      if (name.trim() && name.trim() !== conversation.name) onRename(roomId, name.trim())
      onClose()
    } catch (cause) {
      const responseMessage = (cause as { response?: { data?: { message?: string } } }).response?.data?.message
      setError(responseMessage || 'Không thể cập nhật nhóm. Cần quyền quản lý nhóm trong dự án.')
    } finally {
      setSaving(false)
    }
  }

  return <div onClick={(event) => { if (event.target === event.currentTarget && !saving) onClose() }} className="fixed inset-0 z-[70] flex items-center justify-center bg-neutral-900/60 p-4 backdrop-blur-xs">
    <section role="dialog" aria-modal="true" aria-labelledby="manage-channel-title" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-whiteboard shadow-2xl dark:border-neutral-800 dark:bg-neutral-900">
      <header className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
        <div><h2 id="manage-channel-title" className="text-base font-bold text-neutral-900 dark:text-neutral-100">Thông tin nhóm #{conversation.name}</h2><p className="mt-1 text-xs text-neutral-500">Đổi tên và quản lý thành viên của dự án</p></div>
        <button type="button" disabled={saving} onClick={onClose} aria-label="Đóng" className="rounded p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"><Icon name="close" size={18} /></button>
      </header>
      <div className="space-y-4 overflow-y-auto p-5">
        {error && <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-3 text-xs text-danger-800">{error}</p>}
        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Tên nhóm
          <input maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-whiteboard px-3 py-2 text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200" />
        </label>
        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Tìm thành viên
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tên hoặc email" className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-whiteboard px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200" />
        </label>
        <div className="max-h-72 overflow-y-auto rounded-xl border border-neutral-200 divide-y divide-neutral-100 dark:border-neutral-700 dark:divide-neutral-800">
          {loading ? <p role="status" className="p-4 text-xs text-neutral-500">Đang tải thành viên…</p> : filteredMembers.map((member) => {
            const checked = participantIds.includes(member.id)
            const isSelf = member.id === currentUserId
            return <label key={member.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/60">
              <input type="checkbox" checked={checked} disabled={saving || isSelf} onChange={() => toggle(member.id)} className="rounded text-primary-600" />
              <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-neutral-700 text-whiteboard"><Avatar src={member.avatarUrl} name={member.name} fallback={member.avatar} /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-neutral-800 dark:text-neutral-200">{member.name}{isSelf ? ' (Bạn)' : ''}</span><span className="block text-[11px] text-neutral-500">{member.role}</span></span>
              {checked && <span className="text-[11px] text-primary-700">Đang trong nhóm</span>}
            </label>
          })}
          {!loading && !filteredMembers.length && <p className="p-4 text-xs text-neutral-500">Không có thành viên phù hợp.</p>}
        </div>
        <p className="text-[11px] text-neutral-500">Việc thêm hoặc xóa thành viên được lưu trên máy chủ. API hiện chưa hỗ trợ lưu đổi tên nhóm, nên tên mới chỉ được giữ trong phiên giao diện này.</p>
      </div>
      <footer className="flex justify-end gap-2 border-t border-neutral-200 bg-paper-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <button type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300">Hủy</button>
        <button type="button" disabled={saving || loading || !name.trim()} onClick={() => void save()} className="rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-whiteboard hover:bg-primary-700 disabled:opacity-50">{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
      </footer>
    </section>
  </div>
}
