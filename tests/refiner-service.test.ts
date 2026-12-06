import { describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import { api, type RefinerDraft, type ProductBacklogItemData } from '../src/services/api'
import { refinerService, describeDraft, validateDraft, UncertainSaveError, analysisProblem } from '../src/features/backlog/refiner/refinerService'

const draft: RefinerDraft = { title: 'Lọc danh sách công việc', description: 'Thành viên lọc việc theo Sprint.', acceptanceCriteria: ['Hiển thị đúng Sprint đã chọn'], assumptions: ['Bộ lọc áp dụng cho dự án hiện tại'], questions: ['Giữ bộ lọc sau tải lại?'], outOfScope: [] }
const source = { pbiId: 19, epicId: 4, title: 'Bản gốc', description: 'Mô tả gốc', updatedAt: null }
const current: ProductBacklogItemData = { ...source, storyPoint: 8, priority: 2, status: 'IN_SPRINT', createdAt: '2026-11-26' }
function access(role = 'MANAGER', status = 'ACTIVE', epicProject = 7) {
  vi.spyOn(api.projects, 'get').mockResolvedValue({ data: { projectId: 7, projectRole: role, status } } as never)
  vi.spyOn(api.epics, 'get').mockResolvedValue({ data: { projectId: epicProject } } as never)
}
describe('approved refinement saves', () => {
  it('normalizes proxy/network failures into a user-facing AI unavailable message', () => {
    const problem = analysisProblem(new AxiosError('Internal proxy HTML', 'ERR_NETWORK'))
    expect(problem.code).toBe('REFINER_UNAVAILABLE')
    expect(problem.message).toContain('AI hiện không khả dụng')
    expect(problem.message).not.toContain('HTML')
    expect(problem.retryable).toBe(true)
  })
  it('preserves structured failure diagnostics and caps the cooldown', () => {
    const problem = analysisProblem({ isAxiosError: true, response: { data: { code: 'AI_QUOTA_EXCEEDED', message: 'AI hiện không khả dụng', retryable: true, retryAfterSeconds: 9999, requestId: 'qa-id' } } })
    expect(problem).toMatchObject({ code: 'AI_QUOTA_EXCEEDED', retryAfterSeconds: 300, requestId: 'qa-id' })
  })
  it('stores labeled sections within the BE description limit and rejects invalid points', () => {
    expect(describeDraft(draft)).toContain('Giả định cần xác nhận:')
    expect(describeDraft(draft)).toContain('Tiêu chí nghiệm thu')
    expect(validateDraft({ ...draft, description: 'x'.repeat(10000) }, '')).toContain('10.000')
    for (const points of ['-1', '1.5', 'Infinity', '2147483648']) expect(validateDraft(draft, points)).toBeTruthy()
    expect(validateDraft(draft, '')).toBeNull()
  })
  it('creates only after rechecking permission and Epic, keeps an unestimated storyPoint at zero', async () => {
    access()
    const create = vi.spyOn(api.productBacklog, 'create').mockResolvedValue({ data: current } as never)
    await refinerService.create(7, 4, draft, '')
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ epicId: 4, storyPoint: 0, priority: 3, status: 'NEW' }))
  })
  it.each([['MEMBER', 'ACTIVE', 7], ['MANAGER', 'CLOSED', 7], ['MANAGER', 'ACTIVE', 99]])('rejects forbidden writes (%s, %s, project %i)', async (role, status, projectId) => {
    access(role, status, projectId)
    const create = vi.spyOn(api.productBacklog, 'create')
    await expect(refinerService.create(7, 4, draft, '')).rejects.toThrow()
    expect(create).not.toHaveBeenCalled()
  })
  it('review changes text only and retains authoritative status, estimate and priority', async () => {
    access()
    vi.spyOn(api.productBacklog, 'get').mockResolvedValue({ data: current } as never)
    const update = vi.spyOn(api.productBacklog, 'update').mockResolvedValue({ data: current } as never)
    await refinerService.update(7, source, draft)
    expect(update).toHaveBeenCalledWith(19, expect.objectContaining({ epicId: 4, storyPoint: 8, priority: 2, status: 'IN_SPRINT', title: draft.title }))
  })
  it('rejects stale source text instead of overwriting a newer PBI', async () => {
    access()
    vi.spyOn(api.productBacklog, 'get').mockResolvedValue({ data: { ...current, title: 'Đã được đồng nghiệp cập nhật' } } as never)
    const update = vi.spyOn(api.productBacklog, 'update')
    await expect(refinerService.update(7, source, draft)).rejects.toThrow('đã thay đổi')
    expect(update).not.toHaveBeenCalled()
  })
  it('does not automatically retry an ambiguous write after a disconnection', async () => {
    access()
    const create = vi.spyOn(api.productBacklog, 'create').mockRejectedValue(new AxiosError('Network error', 'ERR_NETWORK'))
    await expect(refinerService.create(7, 4, draft, '')).rejects.toBeInstanceOf(UncertainSaveError)
    expect(create).toHaveBeenCalledTimes(1)
  })
})
