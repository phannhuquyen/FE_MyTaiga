import type { RefinerDraft } from '@/services/api'
import type { PBI } from '../types'

export interface ReadinessCheck {
  label: string
  passed: boolean
  detail: string
}

export interface BacklogInsight {
  checks: ReadinessCheck[]
  score: number
  duplicate: { title: string; code: string; similarity: number } | null
}

const genericTitle = /^(?:task|pbi|feature|cải thiện|cap nhat|cập nhật|tối ưu|toi uu|sửa lỗi|sua loi|fix|update)(?:\s+(?:mới|moi|hệ thống|he thong|chức năng|chuc nang))?$/i
const ignoredWords = new Set(['cua', 'cho', 'mot', 'nhung', 'trong', 'duoc', 'theo', 'va', 'voi', 'cac', 'can', 'user', 'story'])

function words(value: string) {
  return new Set(value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
    .split(/[^a-z0-9]+/).filter(word => word.length > 2 && !ignoredWords.has(word)))
}

function similarity(left: string, right: string) {
  const first = words(left)
  const second = words(right)
  if (!first.size || !second.size) return 0
  let intersection = 0
  for (const word of first) if (second.has(word)) intersection++
  return intersection / (first.size + second.size - intersection)
}

export function assessBacklogDraft(draft: RefinerDraft, existing: PBI[], sourcePbiId?: number): BacklogInsight {
  const title = draft.title.trim()
  const description = draft.description.trim()
  const duplicate = existing.reduce<BacklogInsight['duplicate']>((best, pbi) => {
    if (sourcePbiId && Number(pbi.id) === sourcePbiId) return best
    const score = similarity(title, pbi.title)
    return score >= 0.45 && (!best || score > best.similarity)
      ? { title: pbi.title, code: pbi.code, similarity: score }
      : best
  }, null)

  const checks: ReadinessCheck[] = [
    {
      label: 'Tiêu đề đủ cụ thể',
      passed: title.length >= 8 && !genericTitle.test(title),
      detail: title.length < 8 || genericTitle.test(title) ? 'Nên nêu rõ khả năng hoặc kết quả cần đạt.' : 'Đã có tiêu đề để nhóm nhận diện yêu cầu.',
    },
    {
      label: 'Mô tả có nội dung',
      passed: description.length >= 40,
      detail: description.length >= 40 ? 'Mô tả đã có ngữ cảnh để nhóm tiếp tục rà soát.' : 'Bổ sung người dùng, nhu cầu và kết quả mong muốn.',
    },
    {
      label: 'Có ít nhất 2 tiêu chí nghiệm thu',
      passed: draft.acceptanceCriteria.filter(item => item.trim()).length >= 2,
      detail: 'Tiêu chí giúp thống nhất điều kiện hoàn tất và cách kiểm tra.',
    },
    {
      label: 'Không còn câu hỏi cần làm rõ',
      passed: draft.questions.filter(item => item.trim()).length === 0,
      detail: draft.questions.some(item => item.trim()) ? 'Trả lời hoặc xác nhận các câu hỏi trước khi đưa vào Sprint.' : 'Không còn câu hỏi được đánh dấu cần làm rõ.',
    },
    {
      label: 'Đã cân nhắc giả định hoặc ngoài phạm vi',
      passed: draft.assumptions.some(item => item.trim()) || draft.outOfScope.some(item => item.trim()),
      detail: 'Ghi rõ điều đang giả định hoặc phần không thuộc yêu cầu để tránh hiểu lệch.',
    },
  ]

  return { checks, score: checks.filter(check => check.passed).length, duplicate }
}
