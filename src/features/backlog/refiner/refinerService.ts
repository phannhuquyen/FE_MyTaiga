import axios from 'axios'
import { api, refinerApi, type RefinerDraft, type RefinerSource, type ProductBacklogItemData, type RefinerProblem } from '@/services/api'

export class UncertainSaveError extends Error {}

export function analysisProblem(error: unknown): RefinerProblem {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (data && typeof data === 'object' && typeof data.code === 'string' && typeof data.message === 'string') {
      return { code: data.code, message: data.message, retryable: data.retryable === true,
        requestId: typeof data.requestId === 'string' ? data.requestId : undefined,
        retryAfterSeconds: typeof data.retryAfterSeconds === 'number' ? Math.min(300, Math.max(0, data.retryAfterSeconds)) : undefined }
    }
    if (error.response?.status === 401) return { code: 'AUTH_REQUIRED', message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', retryable: false }
    if (error.response?.status === 403) return { code: 'PROJECT_ACCESS_DENIED', message: 'Bạn không có quyền phân tích dữ liệu của dự án này.', retryable: false }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return { code: 'AI_TIMEOUT', message: 'AI đang phản hồi quá lâu và hiện không khả dụng. Nội dung của bạn được giữ nguyên; hãy thử lại sau.', retryable: true }
    return { code: 'REFINER_UNAVAILABLE', message: 'AI hiện không khả dụng vì chưa kết nối được dịch vụ phân tích. Nội dung của bạn được giữ nguyên. Vui lòng thử lại sau.', retryable: true }
  }
  return { code: 'REFINER_UNAVAILABLE', message: 'AI hiện không khả dụng. Nội dung của bạn được giữ nguyên. Vui lòng thử lại sau.', retryable: true }
}

export function describeDraft(draft: RefinerDraft): string {
  const sections = [draft.description.trim()]
  for (const [label, values] of [
    ['Tiêu chí nghiệm thu (đề xuất đã được rà soát)', draft.acceptanceCriteria],
    ['Giả định cần xác nhận', draft.assumptions],
    ['Câu hỏi cần làm rõ', draft.questions],
    ['Ngoài phạm vi (đề xuất)', draft.outOfScope],
  ] as const) {
    const items = values.map(value => value.trim()).filter(Boolean)
    if (items.length) sections.push(`${label}:\n${items.map(value => `- ${value}`).join('\n')}`)
  }
  return sections.join('\n\n')
}

export function validateDraft(draft: RefinerDraft, points: string): string | null {
  if (draft.title.trim().length < 2 || draft.title.trim().length > 255) return 'Tiêu đề phải có từ 2–255 ký tự.'
  if (!draft.description.trim()) return 'Vui lòng bổ sung mô tả.'
  if (describeDraft(draft).length > 10000) return 'Tổng mô tả và các mục bổ sung vượt giới hạn 10.000 ký tự của Backend.'
  if (points !== '' && (!/^\d+$/.test(points) || !Number.isSafeInteger(Number(points)) || Number(points) > 2147483647)) return 'Story point phải là số nguyên không âm hoặc để trống khi chưa ước lượng.'
  return null
}

async function saveRequest(write: () => Promise<{ data: ProductBacklogItemData }>) {
  try { return (await write()).data }
  catch (error) {
    // POST/PUT may have committed before a timeout/disconnection. Never retry automatically.
    if (axios.isAxiosError(error) && (!error.response || error.response.status >= 500)) {
      throw new UncertainSaveError('Chưa xác định được kết quả lưu. Hãy đóng công cụ và kiểm tra Backlog trước khi tạo/lưu lại để tránh trùng hoặc ghi đè.')
    }
    throw error
  }
}

export const refinerService = {
  analyze: refinerApi.analyze,
  health: refinerApi.health,
  async create(projectId: number, epicId: number, draft: RefinerDraft, points: string) {
    const error = validateDraft(draft, points)
    if (error) throw new Error(error)
    const [project, epic] = await Promise.all([api.projects.get(projectId), api.epics.get(epicId)])
    if (project.data.projectRole !== 'MANAGER' || project.data.status !== 'ACTIVE') throw new Error('Chỉ quản lý của dự án đang hoạt động được tạo PBI.')
    if (epic.data.projectId !== projectId) throw new Error('Epic không thuộc dự án đang chọn.')
    return saveRequest(() => api.productBacklog.create({ epicId, title: draft.title.trim(), description: describeDraft(draft),
      storyPoint: points === '' ? 0 : Number(points), priority: 3, status: 'NEW' }))
  },
  async update(projectId: number, source: RefinerSource, draft: RefinerDraft) {
    const error = validateDraft(draft, '')
    if (error) throw new Error(error)
    const [project, current] = await Promise.all([api.projects.get(projectId), api.productBacklog.get(source.pbiId)])
    if (project.data.projectRole !== 'MANAGER' || project.data.status !== 'ACTIVE') throw new Error('Chỉ quản lý của dự án đang hoạt động được sửa PBI.')
    const epic = await api.epics.get(current.data.epicId)
    if (epic.data.projectId !== projectId) throw new Error('PBI không thuộc dự án đang chọn.')
    if (current.data.title !== source.title || current.data.description !== source.description || current.data.updatedAt !== source.updatedAt || current.data.epicId !== source.epicId) {
      throw new Error('PBI đã thay đổi sau khi phân tích. Hãy phân tích lại bản mới nhất trước khi lưu.')
    }
    // Keep authoritative status, estimate, priority and Epic; only approved text changes.
    return saveRequest(() => api.productBacklog.update(source.pbiId, {
      epicId: current.data.epicId, title: draft.title.trim(), description: describeDraft(draft),
      storyPoint: current.data.storyPoint, priority: current.data.priority, status: current.data.status,
    }))
  },
}
