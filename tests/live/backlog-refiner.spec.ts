import { test, expect, type Page, type APIResponse } from '@playwright/test'
import type { Server } from 'node:http'
import type { BacklogRequest } from '../../src/services/api'

test.skip(!process.env.QA_TEST_PASSWORD, 'Requires the previously supplied QA credentials')
test.setTimeout(90000)
let noAI: Server
let noBackend: Server
let noAIUrl: string
let noBackendUrl: string
const apiRoot = 'http://localhost:5141/api/v1'
const requirement = 'Thành viên muốn lọc công việc theo một Sprint để tập trung vào việc cần làm. Bỏ bộ lọc thì hiển thị lại công việc của dự án. Cần làm rõ có lưu lựa chọn sau khi tải lại hay không.'
const prefix = `QA-Refiner-${Date.now()}`

test.beforeAll(async () => {
  const { createGuideServer } = await import('../../chatbot-server/server.mjs')
  noAI = createGuideServer({ key: '' })
  noBackend = createGuideServer({ key: '', apiUrl: 'http://127.0.0.1:1' })
  for (const server of [noAI, noBackend]) await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  noAIUrl = `http://127.0.0.1:${(noAI.address() as { port: number }).port}`
  noBackendUrl = `http://127.0.0.1:${(noBackend.address() as { port: number }).port}`
})
test.afterAll(async () => {
  for (const server of [noAI, noBackend]) {
    if (!server) continue
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
})
async function login(page: Page, email = 'user1@gmail.com') {
  await page.goto('/login')
  await page.locator('#email-input').fill(email)
  await page.locator('#password-input').fill(process.env.QA_TEST_PASSWORD!)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(email.startsWith('admin') ? /\/admin\/users$/ : /\/projects$/)
}
async function open(page: Page) {
  await page.goto('/projects/1/backlog')
  await page.getByRole('button', { name: 'Tạo bản nháp với AI', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'AI Backlog Refiner' })
  await dialog.getByLabel('Yêu cầu của bạn', { exact: true }).fill(requirement)
  return dialog
}
async function success(response: APIResponse) {
  expect(response.ok(), `API returned HTTP ${response.status()}`).toBe(true)
  return (await response.json()).data
}

test('real user1: Gemini drafts, UI create, persisted data, drawer review, approved update, cleanup', async ({ page }) => {
  await login(page)
  const token = await page.evaluate(() => localStorage.getItem('mytaiga_access_token'))
  const headers = { Authorization: `Bearer ${token}` }
  const created = new Set<number>()
  let epicId: number | undefined
  try {
    const epic = await success(await page.request.post(`${apiRoot}/projects/1/epics`, { headers, data: { title: `${prefix}-Epic`, description: 'Isolated Refiner UI verification', status: 'OPEN' } }))
    epicId = epic.epicId
    const seed = await success(await page.request.post(`${apiRoot}/product-backlog-items`, { headers, data: {
      epicId, title: `${prefix}-Seed`, description: 'Thành viên cần tìm công việc theo Sprint nhanh và dễ dùng.', storyPoint: 8, priority: 2, status: 'NEW',
    } satisfies BacklogRequest }))
    created.add(seed.pbiId)
    let dialog = await open(page)
    await expect(dialog.getByText('Refiner: Đã kết nối', { exact: true })).toBeVisible()
    const analysis = page.waitForResponse(response => response.url().includes('/api/refiner/analyze') && response.request().method() === 'POST')
    await dialog.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
    const aiResponse = await analysis
    expect(aiResponse.status()).toBe(200)
    expect((await aiResponse.json()).provider).toBe('gemini')
    const drafts = dialog.getByRole('article')
    const count = await drafts.count()
    expect(count).toBeGreaterThan(0)
    for (let index = 1; index < count; index++) await drafts.nth(index).getByRole('checkbox').uncheck()
    await dialog.getByLabel('Tiêu đề bản nháp 1', { exact: true }).fill(`${prefix}-Created`)
    await dialog.getByLabel('Epic — bản nháp 1', { exact: true }).selectOption(String(epicId))
    await dialog.getByLabel(/Tôi đã rà soát/).check()
    const saveResponse = page.waitForResponse(response => response.url().endsWith('/product-backlog-items') && response.request().method() === 'POST')
    await dialog.getByRole('button', { name: 'Tạo 1 PBI đã chọn', exact: true }).click()
    const savedResponse = await saveResponse
    expect(savedResponse.status()).toBe(201)
    const saved = (await savedResponse.json()).data
    created.add(saved.pbiId)
    await expect(dialog.getByText(`Đã lưu PBI #${saved.pbiId}`, { exact: true })).toBeVisible()
    const persisted = await success(await page.request.get(`${apiRoot}/product-backlog-items/${saved.pbiId}`, { headers }))
    expect(persisted).toMatchObject({ title: `${prefix}-Created`, epicId, storyPoint: 0, priority: 3, status: 'NEW' })
    expect(persisted.description).toContain('Tiêu chí nghiệm thu')
    await expect(dialog.getByRole('button', { name: 'Đóng', exact: true })).toBeEnabled()
    await page.screenshot({ path: 'artifacts/refiner/live-gemini-saved.png' })
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click()

    await page.goto(`/projects/1/backlog?id=${seed.pbiId}`)
    await page.getByRole('button', { name: 'Rà soát PBI này với AI', exact: true }).click()
    dialog = page.getByRole('dialog', { name: 'AI Backlog Refiner' })
    await expect(dialog.getByLabel('PBI cần rà soát', { exact: true })).toHaveValue(String(seed.pbiId))
    await dialog.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
    await expect(dialog.getByText('Gemini AI', { exact: true })).toBeVisible({ timeout: 60000 })
    await expect(dialog.getByText(seed.description, { exact: true })).toBeVisible()
    await dialog.getByLabel('Tiêu đề bản nháp 1', { exact: true }).fill(`${prefix}-Reviewed`)
    await dialog.getByLabel(/Tôi đã rà soát/).check()
    await dialog.getByRole('button', { name: 'Lưu nội dung PBI', exact: true }).click()
    await expect(dialog.getByText(`Đã lưu PBI #${seed.pbiId}`, { exact: true })).toBeVisible()
    const revised = await success(await page.request.get(`${apiRoot}/product-backlog-items/${seed.pbiId}`, { headers }))
    expect(revised).toMatchObject({ title: `${prefix}-Reviewed`, epicId, storyPoint: 8, priority: 2, status: 'NEW' })
    await expect(dialog.getByRole('button', { name: 'Đóng', exact: true })).toBeEnabled()
    await page.screenshot({ path: 'artifacts/refiner/live-review-saved.png' })
  } finally {
    // Only remove records created by this test; never touch existing project records.
    for (const id of created) expect((await page.request.delete(`${apiRoot}/product-backlog-items/${id}`, { headers })).ok(), `cleanup own PBI ${id}`).toBe(true)
    if (epicId) expect((await page.request.delete(`${apiRoot}/epics/${epicId}`, { headers })).ok(), 'cleanup own Epic').toBe(true)
  }
})

test('real user2: AI not configured returns unavailable; local check is an explicit read-only choice', async ({ page }) => {
  await login(page, 'user2@gmail.com')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/refiner/**', async route => {
    const response = await route.fetch({ url: `${noAIUrl}${new URL(route.request().url()).pathname}` })
    await route.fulfill({ response })
  })
  const dialog = await open(page)
  await expect(dialog.getByText('Gemini: Chưa cấu hình', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('AI hiện không khả dụng')
  await expect(dialog.getByLabel('Yêu cầu của bạn', { exact: true })).toHaveValue(requirement)
  await expect(dialog.getByRole('article')).toHaveCount(0)
  await dialog.getByRole('alert').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'artifacts/refiner/live-ai-unavailable-mobile.png' })
  await dialog.getByRole('button', { name: 'Kiểm tra cơ bản (không dùng AI)', exact: true }).click()
  await expect(dialog.getByText('Quy tắc cục bộ · Không phải AI', { exact: true })).toBeVisible()
  await expect(dialog.getByLabel(/Tôi đã rà soát/)).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Tạo 1 PBI đã chọn' })).toBeDisabled()
})

test('real authenticated FE: Node connection failure preserves input and offers retry', async ({ page }) => {
  await login(page, 'user2@gmail.com')
  await page.route('**/api/refiner/**', route => route.abort('connectionrefused'))
  const dialog = await open(page)
  await dialog.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('AI hiện không khả dụng')
  await expect(dialog.getByLabel('Yêu cầu của bạn', { exact: true })).toHaveValue(requirement)
  await expect(dialog.getByRole('button', { name: 'Thử lại với AI' })).toBeEnabled()
  await expect(dialog.getByRole('article')).toHaveCount(0)
})

test('real Node with unreachable .NET returns BACKEND_UNAVAILABLE to the FE', async ({ page }) => {
  await login(page, 'user2@gmail.com')
  await page.route('**/api/refiner/**', async route => {
    const response = await route.fetch({ url: `${noBackendUrl}${new URL(route.request().url()).pathname}` })
    await route.fulfill({ response })
  })
  const dialog = await open(page)
  await expect(dialog.getByText('.NET: Chưa kết nối', { exact: true })).toBeVisible()
  const analyzed = page.waitForResponse(response => response.url().includes('/api/refiner/analyze'))
  await dialog.getByRole('button', { name: 'Phân tích yêu cầu', exact: true }).click()
  const response = await analyzed
  expect(response.status()).toBe(503)
  expect((await response.json()).code).toBe('BACKEND_UNAVAILABLE')
  await expect(dialog.getByRole('alert')).toContainText('AI hiện không khả dụng')
  await expect(dialog.getByLabel('Yêu cầu của bạn', { exact: true })).toHaveValue(requirement)
  await dialog.getByRole('alert').scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'artifacts/refiner/live-backend-unavailable.png' })
})

test('real Admin account cannot access another project or analyze its data', async ({ page }) => {
  await login(page, 'admin@scrumban.local')
  await page.goto('/projects/1/backlog')
  await expect(page.getByRole('alert').filter({ hasText: 'Không thể truy cập dự án' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo bản nháp với AI', exact: true })).toHaveCount(0)
})
