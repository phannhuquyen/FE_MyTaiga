import { test, expect, type Page } from '@playwright/test'
import type { BacklogRequest, ProductBacklogItemData, RefinerResponse } from '../../src/services/api'

const project = { projectId: 7, projectName: 'MyTaiga Refiner QA', description: null, projectRole: 'MANAGER', status: 'ACTIVE', createdBy: 2 }
const epic = { epicId: 4, projectId: 7, title: 'Quản lý công việc', description: '', color: '', status: 'OPEN' }
const initial: ProductBacklogItemData = { pbiId: 19, epicId: 4, title: 'Lọc công việc', description: 'Lọc công việc nhanh theo Sprint.', storyPoint: 8, priority: 2, status: 'NEW', createdAt: '2026-11-26T00:00:00Z', updatedAt: null }
const draft = { title: 'Lọc công việc theo Sprint', description: 'Thành viên chọn Sprint để tìm công việc.', acceptanceCriteria: ['Chỉ hiển thị công việc thuộc Sprint đã chọn.'], assumptions: ['Bộ lọc chỉ áp dụng dự án hiện tại.'], questions: ['Có cần giữ bộ lọc khi tải lại?'], outOfScope: ['Lọc đồng thời nhiều Sprint.'] }

async function fixtures(page: Page, role = 'MANAGER', failAnalysis = false) {
  const rows = [{ ...initial }]
  const writes: BacklogRequest[] = []
  let analysisAttempts = 0
  await page.addInitScript(() => {
    localStorage.setItem('mytaiga_access_token', 'synthetic-refiner-browser')
    localStorage.setItem('mytaiga_user_info', JSON.stringify({ userId: 2, fullName: 'QA Refiner', email: 'qa@example.test', systemRole: 'USER' }))
    localStorage.setItem('mytaiga_active_project_id', '7')
  })
  await page.route('**/hubs/**', route => route.abort())
  await page.route('**/api/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace('/api/v1', '')
    if (path === '/api/refiner/health') return route.fulfill({ json: { service: 'refiner', backendReachable: true, aiConfigured: true } })
    if (path === '/api/refiner/analyze') {
      analysisAttempts++
      if (failAnalysis && analysisAttempts === 1) return route.fulfill({ status: 503, json: { code: 'AI_UNAVAILABLE', message: 'AI hiện không khả dụng. Vui lòng thử lại sau.', retryable: true } })
      const body = request.postDataJSON()
      const result: RefinerResponse = { provider: 'gemini', summary: 'Yêu cầu cần làm rõ cách lưu bộ lọc.', notice: 'Bản nháp AI cần được rà soát.',
        issues: [{ severity: 'warning', message: 'Từ “nhanh” chưa có điều kiện kiểm chứng.', suggestion: 'Thống nhất kết quả đo lường.' }], drafts: [draft],
        source: body.mode === 'review' ? { pbiId: 19, epicId: 4, title: initial.title, description: initial.description, updatedAt: null } : null }
      return route.fulfill({ json: result })
    }
    let data: unknown = { items: [], total: 0, page: 1, pageSize: 100 }
    if (path === '/users/me') data = { userId: 2, fullName: 'QA Refiner', email: 'qa@example.test', systemRole: 'USER' }
    else if (path === '/projects/7') data = { ...project, projectRole: role }
    else if (path === '/projects') data = { items: [{ ...project, projectRole: role }], total: 1 }
    else if (path === '/epics/4') data = epic
    else if (path.endsWith('/epics')) data = { items: [epic], total: 1 }
    else if (path === '/product-backlog-items' && request.method() === 'POST') {
      const body = request.postDataJSON() as BacklogRequest
      writes.push(body)
      const item = { ...initial, ...body, pbiId: 20 }
      rows.push(item)
      data = item
    } else if (path === '/product-backlog-items/19' && request.method() === 'PUT') {
      const body = request.postDataJSON() as BacklogRequest
      writes.push(body)
      Object.assign(rows[0], body)
      data = rows[0]
    } else if (path === '/product-backlog-items/19') data = rows[0]
    else if (path === '/product-backlog-items') data = { items: rows, total: rows.length }
    else if (path.endsWith('/unread-count')) data = { unreadCount: 0 }
    else if (path === '/chat/rooms') data = []
    return route.fulfill({ json: { success: true, message: 'QA fixture', data } })
  })
  await page.goto('/projects/7/backlog')
  await page.getByRole('button', { name: 'AI Backlog Refiner', exact: true }).click()
  return { writes }
}

test('generate, edit, approve and save with the existing PBI API', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const { writes } = await fixtures(page)
  await page.getByLabel('Yêu cầu của bạn', { exact: true }).fill('Thành viên muốn lọc công việc theo Sprint để tìm nhanh công việc cần làm.')
  await page.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Backlog Refiner' })
  await expect(dialog.getByText('Gemini AI', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Tạo 1 PBI đã chọn' })).toBeDisabled()
  await dialog.getByLabel('Tiêu đề bản nháp 1', { exact: true }).fill('Lọc Sprint — nội dung đã duyệt')
  await dialog.getByLabel('Epic — bản nháp 1', { exact: true }).selectOption('4')
  await dialog.getByLabel(/Tôi đã rà soát/).check()
  await page.screenshot({ path: 'artifacts/refiner/desktop-approved.png' })
  await dialog.getByRole('button', { name: 'Tạo 1 PBI đã chọn' }).click()
  await expect(dialog.getByText('Đã lưu PBI #20', { exact: true })).toBeVisible()
  expect(writes).toHaveLength(1)
  expect(writes[0]).toMatchObject({ epicId: 4, title: 'Lọc Sprint — nội dung đã duyệt', storyPoint: 0, priority: 3, status: 'NEW' })
  expect(writes[0].description).toContain('Giả định cần xác nhận')
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()
  await expect(page.getByText('Lọc Sprint — nội dung đã duyệt', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('review shows original, saves approved text and preserves existing attributes', async ({ page }) => {
  const { writes } = await fixtures(page)
  await page.getByRole('button', { name: 'Rà soát PBI hiện có' }).click()
  await page.getByLabel('PBI cần rà soát', { exact: true }).selectOption('19')
  await page.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Backlog Refiner' })
  await expect(dialog.getByText(initial.description!, { exact: true })).toBeVisible()
  await dialog.getByLabel(/Tôi đã rà soát/).check()
  await dialog.getByRole('button', { name: 'Lưu nội dung PBI', exact: true }).click()
  await expect(dialog.getByText('Đã lưu PBI #19', { exact: true })).toBeVisible()
  expect(writes).toHaveLength(1)
  expect(writes[0]).toMatchObject({ epicId: 4, storyPoint: 8, priority: 2, status: 'NEW' })
})

test('mobile error/retry, no dialog overflow, keyboard focus returns to launcher', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await fixtures(page, 'MANAGER', true)
  const input = page.getByLabel('Yêu cầu của bạn', { exact: true })
  await input.fill('Thành viên muốn lọc danh sách theo Sprint đang chọn.')
  await page.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('AI hiện không khả dụng')
  await expect(input).toHaveValue('Thành viên muốn lọc danh sách theo Sprint đang chọn.')
  await page.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Backlog Refiner' })
  await expect(dialog.getByText('Gemini AI', { exact: true })).toBeVisible()
  const box = await dialog.boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: 'artifacts/refiner/mobile-results.png' })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'AI Backlog Refiner', exact: true })).toBeFocused()
})

test('member sees results but cannot approve or write', async ({ page }) => {
  const { writes } = await fixtures(page, 'MEMBER')
  await page.getByLabel('Yêu cầu của bạn', { exact: true }).fill('Thành viên muốn lọc danh sách theo Sprint đang chọn.')
  await page.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Backlog Refiner' })
  await expect(dialog.getByText('Gemini AI', { exact: true })).toBeVisible()
  await expect(dialog.getByLabel(/Tôi đã rà soát/)).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Tạo 1 PBI đã chọn' })).toBeDisabled()
  expect(writes).toEqual([])
})
