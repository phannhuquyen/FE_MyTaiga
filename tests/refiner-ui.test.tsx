import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import BacklogRefiner from '../src/features/backlog/refiner/BacklogRefiner'
import { refinerService, UncertainSaveError } from '../src/features/backlog/refiner/refinerService'
import type { RefinerDraft, RefinerResponse } from '../src/services/api'

const draft: RefinerDraft = { title: 'Lọc công việc theo Sprint', description: 'Tìm công việc của Sprint đang chọn.', acceptanceCriteria: ['Kết quả khớp Sprint'], assumptions: [], questions: ['Giữ bộ lọc sau tải lại?'], outOfScope: [] }
const response: RefinerResponse = { provider: 'gemini', summary: 'Hai hạng mục đề xuất', notice: 'Cần rà soát', issues: [], drafts: [draft], source: null }
function mount(canSave = true) {
  const close = vi.fn(), changed = vi.fn().mockResolvedValue(undefined)
  render(<BacklogRefiner projectId={7} epics={[{ id: '4', name: 'Quản lý công việc', color: '', pbiCount: 0 }]} pbis={[]} canSave={canSave} onClose={close} onChanged={changed} />)
  return { close, changed }
}
async function analyze(result = response) {
  vi.spyOn(refinerService, 'analyze').mockResolvedValue(result)
  fireEvent.change(screen.getByLabelText('Yêu cầu của bạn'), { target: { value: 'Thành viên muốn lọc công việc theo Sprint đang chọn.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Phân tích yêu cầu' }))
  await screen.findByText(result.summary)
}
it('requires Epic and explicit review; resetting approval after edits prevents an accidental write', async () => {
  const create = vi.spyOn(refinerService, 'create').mockResolvedValue({ pbiId: 20 } as never)
  const { changed } = mount()
  await analyze()
  const save = screen.getByRole('button', { name: 'Tạo 1 PBI đã chọn' }) as HTMLButtonElement
  expect(save.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Epic — bản nháp 1'), { target: { value: '4' } })
  const approve = screen.getByLabelText(/Tôi đã rà soát/)
  fireEvent.click(approve)
  expect(save.disabled).toBe(false)
  fireEvent.change(screen.getByLabelText('Tiêu đề bản nháp 1'), { target: { value: 'Tiêu đề đã sửa' } })
  expect(save.disabled).toBe(true)
  fireEvent.click(approve)
  fireEvent.click(save)
  await screen.findByText('Đã lưu PBI #20')
  expect(create).toHaveBeenCalledWith(7, 4, expect.objectContaining({ title: 'Tiêu đề đã sửa' }), '')
  expect(changed).toHaveBeenCalledTimes(1)
})
it('keeps successful batch items and retries only the remaining rejected write', async () => {
  const create = vi.spyOn(refinerService, 'create').mockResolvedValueOnce({ pbiId: 20 } as never).mockRejectedValueOnce(new Error('PBI chưa hợp lệ')).mockResolvedValueOnce({ pbiId: 21 } as never)
  mount()
  await analyze({ ...response, drafts: [draft, { ...draft, title: 'Xóa bộ lọc' }] })
  for (const index of [1, 2]) fireEvent.change(screen.getByLabelText(`Epic — bản nháp ${index}`), { target: { value: '4' } })
  fireEvent.click(screen.getByLabelText(/Tôi đã rà soát/))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 2 PBI đã chọn' }))
  await screen.findByText('PBI chưa hợp lệ')
  expect(screen.getByText('Đã lưu PBI #20')).toBeTruthy()
  fireEvent.click(screen.getByLabelText(/Tôi đã rà soát/))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 1 PBI đã chọn' }))
  await screen.findByText('Đã lưu PBI #21')
  expect(create.mock.calls.map(call => call[2].title)).toEqual([draft.title, 'Xóa bộ lọc', 'Xóa bộ lọc'])
})
it('locks uncertain saves against duplicate attempts', async () => {
  const create = vi.spyOn(refinerService, 'create').mockRejectedValue(new UncertainSaveError('Kiểm tra Backlog trước khi thử lại.'))
  mount()
  await analyze()
  fireEvent.change(screen.getByLabelText('Epic — bản nháp 1'), { target: { value: '4' } })
  fireEvent.click(screen.getByLabelText(/Tôi đã rà soát/))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo 1 PBI đã chọn' }))
  await screen.findByText('Cần kiểm tra kết quả lưu')
  expect((screen.getByLabelText(/Tôi đã rà soát/) as HTMLInputElement).disabled).toBe(true)
  expect(create).toHaveBeenCalledTimes(1)
})
it('members can analyze but cannot save; model text is escaped', async () => {
  mount(false)
  await analyze({ ...response, provider: 'local-rules', summary: '<img src=x onerror=alert(1)>' })
  expect(screen.getByText('Quy tắc cục bộ · Không phải AI')).toBeTruthy()
  expect(within(screen.getByRole('dialog')).queryByRole('img')).toBeNull()
  expect((screen.getByLabelText(/Tôi đã rà soát/) as HTMLInputElement).disabled).toBe(true)
})
it('retains input after failure and supports retry and Escape', async () => {
  vi.spyOn(refinerService, 'analyze').mockRejectedValueOnce(new Error('Dịch vụ chưa sẵn sàng')).mockResolvedValueOnce(response)
  const { close } = mount()
  fireEvent.change(screen.getByLabelText('Yêu cầu của bạn'), { target: { value: 'Thành viên muốn lọc công việc theo Sprint đang chọn.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Phân tích yêu cầu' }))
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: 'Phân tích yêu cầu' }))
  await screen.findByText(response.summary)
  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1))
})
it('AI failures never create drafts; basic checks only run after an explicit user action', async () => {
  const analyzeRequest = vi.spyOn(refinerService, 'analyze').mockRejectedValueOnce({ isAxiosError: true, response: { status: 503,
    data: { code: 'AI_UNAVAILABLE', message: 'AI hiện không khả dụng. Vui lòng thử lại sau.', retryable: true, requestId: 'qa-request' } } })
    .mockResolvedValueOnce({ ...response, provider: 'local-rules' })
  mount()
  const input = screen.getByLabelText('Yêu cầu của bạn')
  fireEvent.change(input, { target: { value: 'Thành viên muốn lọc công việc theo Sprint đang chọn.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Phân tích yêu cầu' }))
  const alert = await screen.findByRole('alert')
  expect(within(alert).getByRole('heading').textContent).toBe('AI hiện không khả dụng')
  expect(screen.queryByRole('article')).toBeNull()
  expect((input as HTMLTextAreaElement).value).toContain('Thành viên muốn lọc')
  expect(analyzeRequest).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra cơ bản (không dùng AI)' }))
  await screen.findByText('Quy tắc cục bộ · Không phải AI')
  expect(analyzeRequest.mock.calls[1][0].engine).toBe('local-rules')
})
it('respects Retry-After instead of repeatedly calling a busy AI', async () => {
  const request = vi.spyOn(refinerService, 'analyze').mockRejectedValue({ isAxiosError: true, response: { status: 429,
    data: { code: 'AI_QUOTA_EXCEEDED', message: 'AI hết hạn mức.', retryable: true, retryAfterSeconds: 60 } } })
  mount()
  fireEvent.change(screen.getByLabelText('Yêu cầu của bạn'), { target: { value: 'Thành viên muốn lọc công việc theo Sprint đang chọn.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Phân tích yêu cầu' }))
  await screen.findByRole('alert')
  const buttons = screen.getAllByRole('button', { name: /Thử lại sau/ }) as HTMLButtonElement[]
  expect(buttons.every(button => button.disabled)).toBe(true)
  expect(request).toHaveBeenCalledTimes(1)
})
